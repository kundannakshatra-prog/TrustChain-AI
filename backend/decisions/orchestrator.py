"""13-stage deterministic decision orchestrator."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.audit.event_store import append_audit_event
from backend.decisions.trace_builder import build_decision_trace_payload
from backend.decisions.uncertainty import compute_uncertainty_indicators
from backend.evidence.completeness import evaluate_completeness
from backend.evidence.conflict_detection import detect_case_conflicts
from backend.evidence.validation import validate_case_evidence
from backend.models.case import Case, Document
from backend.models.decision import DecisionRun, DecisionTrace
from backend.models.evidence import Conflict, EvidenceItem
from backend.policy.engine import get_active_policy_version, run_policy_engine


def execute_decision_pipeline(
    db: Session,
    *,
    organization_id: uuid.UUID,
    case_id: uuid.UUID,
    policy_version_id: uuid.UUID | None = None,
    actor_id: uuid.UUID | None = None,
) -> DecisionRun:
    """Execute the complete 13-stage deterministic decision pipeline."""
    # Stage 1: Load case
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == organization_id)
    )
    if not case:
        raise ValueError("Case not found")

    # Stage 2: Load evidence & provenance (Stage 4 eager loaded)
    evidence_items = list(
        db.scalars(
            select(EvidenceItem)
            .options(selectinload(EvidenceItem.provenance))
            .where(EvidenceItem.case_id == case.id, EvidenceItem.organization_id == organization_id)
            .order_by(EvidenceItem.created_at.asc())
        ).all()
    )
    documents = list(
        db.scalars(
            select(Document)
            .where(Document.case_id == case.id, Document.organization_id == organization_id)
            .order_by(Document.created_at.asc())
        ).all()
    )

    # Stage 3: Validate evidence
    validation = validate_case_evidence(evidence_items)

    # Stage 7 (loaded early for tolerances & required evidence): Load immutable policy version
    policy_version = get_active_policy_version(
        db,
        organization_id=organization_id,
        policy_version_id=policy_version_id,
    )
    thresholds = policy_version.rules_json.get("thresholds", {})
    tolerances = {
        "monthly_income_relative_pct": thresholds.get("monthly_income_conflict_tolerance_pct", 10.0),
        "stale_evidence_days": thresholds.get("stale_evidence_days", 90),
    }

    # Stage 5: Run conflict detection
    detect_case_conflicts(
        db,
        organization_id=organization_id,
        case_id=case.id,
        evidence_items=evidence_items,
        tolerances=tolerances,
    )
    all_conflicts = list(
        db.scalars(
            select(Conflict)
            .options(selectinload(Conflict.evidence_links))
            .where(Conflict.case_id == case.id, Conflict.organization_id == organization_id)
            .order_by(Conflict.created_at.asc())
        ).all()
    )

    # Stage 6: Check completeness
    missing_requirements, completeness_ratio = evaluate_completeness(
        db,
        organization_id=organization_id,
        case_id=case.id,
        evidence_items=evidence_items,
        policy_version=policy_version,
    )

    # Stage 8: Evaluate policy deterministically
    eval_result = run_policy_engine(
        case=case,
        policy_version=policy_version,
        evidence_items=evidence_items,
        conflicts=all_conflicts,
        missing_requirements=missing_requirements,
    )

    # Stage 9: Calculate multi-dimensional uncertainty indicators
    uncertainty = compute_uncertainty_indicators(
        db,
        organization_id=organization_id,
        evidence_items=evidence_items,
        conflicts=all_conflicts,
        missing_requirements=missing_requirements,
        completeness_ratio=completeness_ratio,
    )

    # Stage 10: Determine decision state & create DecisionRun
    decision_run = DecisionRun(
        organization_id=organization_id,
        case_id=case.id,
        policy_version_id=policy_version.id,
        triggered_by_id=actor_id,
        decision_state=eval_result.decision_state,
        reason_codes=eval_result.reason_codes,
        policy_checks_json=eval_result.checks,
        uncertainty_json=uncertainty,
        summary=eval_result.summary,
        human_review_status="REQUIRED" if eval_result.decision_state == "REVIEW_REQUIRED" else "PENDING",
        is_demo=case.is_demo,
    )
    db.add(decision_run)
    db.flush()

    # Update case status to reflect latest decision state
    case.status = eval_result.decision_state

    # Stage 11: Generate machine-readable verifiable decision trace
    trace_payload, trace_hash = build_decision_trace_payload(
        case=case,
        decision_run=decision_run,
        policy_version=policy_version,
        documents=documents,
        evidence_items=evidence_items,
        conflicts=all_conflicts,
        missing_requirements=missing_requirements,
        validation_report={
            "valid_count": len(validation.valid_evidence_ids),
            "invalid_evidence": validation.invalid_evidence,
            "ambiguous_evidence_ids": validation.ambiguous_evidence_ids,
        },
    )
    trace = DecisionTrace(
        organization_id=organization_id,
        decision_run_id=decision_run.id,
        schema_version="1.0.0",
        trace_payload=trace_payload,
        trace_hash=trace_hash,
    )
    db.add(trace)
    db.flush()

    # Stage 12: Record hash-linked audit event
    append_audit_event(
        db,
        organization_id=organization_id,
        case_id=case.id,
        actor_id=actor_id,
        event_type="DECISION_EXECUTED",
        event_payload={
            "decision_id": str(decision_run.id),
            "decision_state": decision_run.decision_state,
            "reason_codes": decision_run.reason_codes,
            "policy_version_id": str(policy_version.id),
            "policy_content_hash": policy_version.content_hash,
            "trace_hash": trace_hash,
        },
    )

    # Stage 13: Persist decision
    db.commit()
    db.refresh(decision_run)
    return decision_run
