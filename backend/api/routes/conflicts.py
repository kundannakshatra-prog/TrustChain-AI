"""Conflict detection, missing-requirements, and evidence-graph analysis routes."""

from typing import Any
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from backend.audit.event_store import append_audit_event
from backend.database.base import utcnow
from backend.database.session import get_db
from backend.decisions.trace_builder import build_evidence_graph
from backend.dependencies import AuthContext, get_current_auth
from backend.evidence.completeness import evaluate_completeness
from backend.evidence.conflict_detection import detect_case_conflicts
from backend.evidence.validation import validate_case_evidence
from backend.models.case import Case, Document
from backend.models.decision import DecisionRun, PolicyVersion
from backend.models.evidence import Conflict, EvidenceItem, MissingRequirement
from backend.schemas import ConflictResolveRequest, ConflictResponse, MissingRequirementResponse

router = APIRouter(tags=["Analysis & Conflicts"])


def _serialize_conflict(c: Conflict) -> ConflictResponse:
    return ConflictResponse(
        id=c.id,
        case_id=c.case_id,
        conflict_type=c.conflict_type,
        field_name=c.field_name,
        severity=c.severity,
        status=c.status,
        description=c.description,
        details_json=c.details_json,
        tolerance_applied=c.tolerance_applied,
        evidence_ids=[link.evidence_id for link in c.evidence_links],
        reviewer_id=c.reviewer_id,
        reviewed_at=c.reviewed_at,
        resolution_rationale=c.resolution_rationale,
        created_at=c.created_at,
    )


@router.post("/cases/{case_id}/analyze")
def analyze_case(
    case_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    evidence_items = list(
        db.scalars(
            select(EvidenceItem).where(
                EvidenceItem.case_id == case.id, EvidenceItem.organization_id == auth.organization_id
            )
        ).all()
    )
    validation = validate_case_evidence(evidence_items)

    policy = db.scalar(
        select(PolicyVersion)
        .where(
            PolicyVersion.organization_id == auth.organization_id,
            PolicyVersion.status == "PUBLISHED",
        )
        .order_by(desc(PolicyVersion.is_default), desc(PolicyVersion.version_number))
        .limit(1)
    )
    tolerances = None
    if policy and isinstance(policy.rules_json, dict):
        t = policy.rules_json.get("thresholds", {})
        tolerances = {
            "monthly_income_relative_pct": t.get("monthly_income_conflict_tolerance_pct", 10.0),
            "stale_evidence_days": t.get("stale_evidence_days", 90),
        }

    new_conflicts = detect_case_conflicts(
        db,
        organization_id=auth.organization_id,
        case_id=case.id,
        evidence_items=evidence_items,
        tolerances=tolerances,
    )
    missing_reqs, completeness_ratio = evaluate_completeness(
        db,
        organization_id=auth.organization_id,
        case_id=case.id,
        evidence_items=evidence_items,
        policy_version=policy,
    )

    all_conflicts = list(
        db.scalars(
            select(Conflict)
            .options(selectinload(Conflict.evidence_links))
            .where(Conflict.case_id == case.id, Conflict.organization_id == auth.organization_id)
        ).all()
    )

    append_audit_event(
        db,
        organization_id=auth.organization_id,
        case_id=case.id,
        actor_id=auth.user_id,
        event_type="CASE_ANALYZED",
        event_payload={
            "evidence_count": len(evidence_items),
            "new_conflicts": len(new_conflicts),
            "total_conflicts": len(all_conflicts),
            "missing_requirements": len(missing_reqs),
            "completeness_ratio": completeness_ratio,
        },
    )
    db.commit()

    return {
        "case_id": str(case.id),
        "evidence_count": len(evidence_items),
        "valid_evidence_count": len(validation.valid_evidence_ids),
        "invalid_evidence": validation.invalid_evidence,
        "completeness_ratio": completeness_ratio,
        "conflicts": [_serialize_conflict(c).model_dump() for c in all_conflicts],
        "missing_requirements": [MissingRequirementResponse.model_validate(m).model_dump() for m in missing_reqs],
    }


@router.get("/cases/{case_id}/conflicts", response_model=list[ConflictResponse])
def list_case_conflicts(
    case_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[ConflictResponse]:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    conflicts = db.scalars(
        select(Conflict)
        .options(selectinload(Conflict.evidence_links))
        .where(Conflict.case_id == case.id, Conflict.organization_id == auth.organization_id)
        .order_by(Conflict.created_at.desc())
    ).all()
    return [_serialize_conflict(c) for c in conflicts]


@router.patch("/conflicts/{conflict_id}", response_model=ConflictResponse)
def resolve_conflict(
    conflict_id: uuid.UUID,
    body: ConflictResolveRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> ConflictResponse:
    conflict = db.scalar(
        select(Conflict)
        .options(selectinload(Conflict.evidence_links))
        .where(Conflict.id == conflict_id, Conflict.organization_id == auth.organization_id)
    )
    if not conflict:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conflict not found")

    conflict.status = body.status
    conflict.reviewer_id = auth.user_id
    conflict.reviewed_at = utcnow()
    conflict.resolution_rationale = body.rationale.strip()

    append_audit_event(
        db,
        organization_id=auth.organization_id,
        case_id=conflict.case_id,
        actor_id=auth.user_id,
        event_type="CONFLICT_REVIEWED",
        event_payload={
            "conflict_id": str(conflict.id),
            "new_status": body.status,
            "rationale": conflict.resolution_rationale,
        },
    )
    db.commit()
    db.refresh(conflict)
    return _serialize_conflict(conflict)


@router.get("/cases/{case_id}/missing-requirements", response_model=list[MissingRequirementResponse])
def list_missing_requirements(
    case_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[MissingRequirementResponse]:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    reqs = db.scalars(
        select(MissingRequirement)
        .where(MissingRequirement.case_id == case.id, MissingRequirement.organization_id == auth.organization_id)
        .order_by(MissingRequirement.created_at.asc())
    ).all()
    return [MissingRequirementResponse.model_validate(m) for m in reqs]


@router.get("/cases/{case_id}/evidence-graph")
def get_evidence_graph(
    case_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    documents = list(
        db.scalars(
            select(Document).where(Document.case_id == case.id, Document.organization_id == auth.organization_id)
        ).all()
    )
    evidence_items = list(
        db.scalars(
            select(EvidenceItem).where(
                EvidenceItem.case_id == case.id, EvidenceItem.organization_id == auth.organization_id
            )
        ).all()
    )
    conflicts = list(
        db.scalars(
            select(Conflict)
            .options(selectinload(Conflict.evidence_links))
            .where(Conflict.case_id == case.id, Conflict.organization_id == auth.organization_id)
        ).all()
    )
    latest_decision = db.scalar(
        select(DecisionRun)
        .where(DecisionRun.case_id == case.id, DecisionRun.organization_id == auth.organization_id)
        .order_by(DecisionRun.created_at.desc())
        .limit(1)
    )
    return build_evidence_graph(
        documents=documents,
        evidence_items=evidence_items,
        conflicts=conflicts,
        latest_decision=latest_decision,
    )
