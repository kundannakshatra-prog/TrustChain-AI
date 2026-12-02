"""System health, readiness, and public demo-bridge endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from backend.audit.event_store import verify_organization_audit_chain
from backend.config import Settings, get_settings
from backend.database.session import check_database_connection, get_db
from backend.decisions.trace_builder import build_evidence_graph
from backend.feedback.attribution import summarize_error_attributions
from backend.feedback.calibration import compute_calibration_report
from backend.models.case import Case, Document
from backend.models.decision import DecisionRun, DecisionTrace
from backend.models.evidence import Conflict, EvidenceItem, MissingRequirement
from backend.models.feedback import Outcome
from backend.models.organization import Organization

router = APIRouter(tags=["System & Demo"])


@router.get("/health")
def health(settings: Settings = Depends(get_settings)) -> dict[str, Any]:
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.app_env,
    }


@router.get("/ready")
def ready(db: Session = Depends(get_db), settings: Settings = Depends(get_settings)) -> dict[str, Any]:
    db_ok = check_database_connection(db)
    if not db_ok:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection unavailable",
        )
    return {
        "status": "ready",
        "database": "connected",
        "gemini_configured": settings.gemini_configured,
        "ai_provider_mode": settings.ai_provider_mode,
    }


@router.get("/demo/scenario")
def get_public_demo_scenario(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Read-only snapshot of the seeded synthetic demonstration case powered by real backend data."""
    org = db.scalar(select(Organization).where(Organization.slug == "trustchain-demo"))
    if not org:
        return {"seeded": False, "message": "Demo environment has not been seeded yet."}

    demo_case = db.scalar(
        select(Case)
        .where(Case.organization_id == org.id, Case.is_demo.is_(True))
        .order_by(desc(Case.created_at))
        .limit(1)
    )
    if not demo_case:
        return {"seeded": False, "message": "No demo case found."}

    docs = list(db.scalars(select(Document).where(Document.case_id == demo_case.id)).all())
    evidence = list(
        db.scalars(
            select(EvidenceItem)
            .options(selectinload(EvidenceItem.provenance))
            .where(EvidenceItem.case_id == demo_case.id)
        ).all()
    )
    conflicts = list(
        db.scalars(
            select(Conflict)
            .options(selectinload(Conflict.evidence_links))
            .where(Conflict.case_id == demo_case.id)
        ).all()
    )
    missing = list(db.scalars(select(MissingRequirement).where(MissingRequirement.case_id == demo_case.id)).all())
    decision = db.scalar(
        select(DecisionRun)
        .where(DecisionRun.case_id == demo_case.id)
        .order_by(desc(DecisionRun.created_at))
        .limit(1)
    )
    trace = (
        db.scalar(select(DecisionTrace).where(DecisionTrace.decision_run_id == decision.id))
        if decision
        else None
    )
    outcomes = (
        list(
            db.scalars(
                select(Outcome)
                .options(selectinload(Outcome.attributions))
                .where(Outcome.decision_run_id == decision.id)
            ).all()
        )
        if decision
        else []
    )
    graph = build_evidence_graph(
        documents=docs,
        evidence_items=evidence,
        conflicts=conflicts,
        latest_decision=decision,
    )
    audit_integrity = verify_organization_audit_chain(db, org.id)
    calibration = compute_calibration_report(db, organization_id=org.id)
    attribution = summarize_error_attributions(db, org.id)

    return {
        "seeded": True,
        "synthetic_data_notice": (
            "All applicant details, documents, and observed outcomes in this demonstration are synthetic "
            "engineering fixtures."
        ),
        "case": {
            "id": str(demo_case.id),
            "reference_code": demo_case.reference_code,
            "applicant_name": demo_case.applicant_name,
            "loan_purpose": demo_case.loan_purpose,
            "requested_amount": str(demo_case.requested_amount),
            "currency": demo_case.currency,
            "status": demo_case.status,
        },
        "documents": [
            {
                "id": str(d.id),
                "filename": d.original_filename,
                "document_type": d.document_type,
                "mime_type": d.mime_type,
                "sha256_hash": d.sha256_hash,
                "page_count": d.page_count,
                "extraction_status": d.extraction_status,
            }
            for d in docs
        ],
        "evidence": [
            {
                "id": str(e.id),
                "field_name": e.field_name,
                "category": e.category,
                "value_raw": e.value_raw,
                "currency": e.currency,
                "source_page": e.source_page,
                "supporting_snippet": e.supporting_snippet,
                "extraction_confidence": e.extraction_confidence,
                "ambiguity_status": e.ambiguity_status,
                "provenance_hash": e.provenance.integrity_hash if e.provenance else None,
            }
            for e in evidence
        ],
        "conflicts": [
            {
                "id": str(c.id),
                "conflict_type": c.conflict_type,
                "field_name": c.field_name,
                "severity": c.severity,
                "status": c.status,
                "description": c.description,
                "evidence_ids": [str(link.evidence_id) for link in c.evidence_links],
            }
            for c in conflicts
        ],
        "missing_requirements": [
            {
                "id": str(m.id),
                "requirement_key": m.requirement_key,
                "reason_code": m.reason_code,
                "severity": m.severity,
                "status": m.status,
                "description": m.description,
            }
            for m in missing
        ],
        "decision": {
            "id": str(decision.id),
            "decision_state": decision.decision_state,
            "reason_codes": decision.reason_codes,
            "summary": decision.summary,
            "policy_checks": decision.policy_checks_json,
            "uncertainty": decision.uncertainty_json,
            "human_review_status": decision.human_review_status,
        }
        if decision
        else None,
        "trace_hash": trace.trace_hash if trace else None,
        "audit_integrity": audit_integrity,
        "evidence_graph": graph,
        "outcomes": [
            {
                "id": str(o.id),
                "actual_outcome": o.actual_outcome,
                "predicted_outcome": o.predicted_outcome,
                "discrepancy_detected": o.discrepancy_detected,
                "is_simulated": o.is_simulated,
                "verification_source": o.verification_source,
                "attributions": [
                    {"category": a.category, "description": a.description} for a in o.attributions
                ],
            }
            for o in outcomes
        ],
        "calibration": calibration,
        "error_attribution": attribution,
    }


@router.post("/demo/reset")
def reset_demo_scenario() -> dict[str, Any]:
    """Reset and replay the seeded synthetic demonstration lifecycle."""
    from scripts.seed_demo import seed_demo_environment

    return seed_demo_environment(reset=True)

