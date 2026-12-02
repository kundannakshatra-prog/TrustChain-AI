"""Dashboard overview, calibration, and error attribution analytics routes."""

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.audit.event_store import verify_organization_audit_chain
from backend.config import Settings, get_settings
from backend.database.session import get_db
from backend.dependencies import AuthContext, get_current_auth
from backend.feedback.attribution import summarize_error_attributions
from backend.feedback.calibration import compute_calibration_report
from backend.models.audit import AuditEvent
from backend.models.case import Case, Document
from backend.models.decision import DecisionRun, PolicyVersion
from backend.models.evidence import Conflict, EvidenceItem, MissingRequirement

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview")
def get_analytics_overview(
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    org_id = auth.organization_id

    total_cases = db.scalar(select(func.count(Case.id)).where(Case.organization_id == org_id)) or 0
    review_required_cases = (
        db.scalar(
            select(func.count(Case.id)).where(
                Case.organization_id == org_id,
                Case.status == "REVIEW_REQUIRED",
            )
        )
        or 0
    )
    open_conflicts = (
        db.scalar(
            select(func.count(Conflict.id)).where(
                Conflict.organization_id == org_id,
                Conflict.status.in_(["OPEN", "UNDER_REVIEW"]),
            )
        )
        or 0
    )
    missing_requirements = (
        db.scalar(
            select(func.count(MissingRequirement.id)).where(
                MissingRequirement.organization_id == org_id
            )
        )
        or 0
    )
    total_documents = db.scalar(select(func.count(Document.id)).where(Document.organization_id == org_id)) or 0
    total_evidence = db.scalar(select(func.count(EvidenceItem.id)).where(EvidenceItem.organization_id == org_id)) or 0
    published_policies = (
        db.scalar(
            select(func.count(PolicyVersion.id)).where(
                PolicyVersion.organization_id == org_id,
                PolicyVersion.status == "PUBLISHED",
            )
        )
        or 0
    )

    recent_decisions = db.scalars(
        select(DecisionRun)
        .where(DecisionRun.organization_id == org_id)
        .order_by(DecisionRun.created_at.desc())
        .limit(8)
    ).all()

    recent_activity = db.scalars(
        select(AuditEvent)
        .where(AuditEvent.organization_id == org_id)
        .order_by(AuditEvent.sequence_number.desc())
        .limit(10)
    ).all()

    audit_integrity = verify_organization_audit_chain(db, org_id)

    return {
        "metrics": {
            "total_cases": int(total_cases),
            "cases_requiring_review": int(review_required_cases),
            "open_conflicts": int(open_conflicts),
            "missing_requirements": int(missing_requirements),
            "total_documents": int(total_documents),
            "total_evidence_items": int(total_evidence),
            "published_policies": int(published_policies),
        },
        "recent_decisions": [
            {
                "id": str(d.id),
                "case_id": str(d.case_id),
                "decision_state": d.decision_state,
                "reason_codes": d.reason_codes,
                "human_review_status": d.human_review_status,
                "is_demo": d.is_demo,
                "created_at": d.created_at.isoformat(),
            }
            for d in recent_decisions
        ],
        "recent_activity": [
            {
                "id": str(a.id),
                "sequence_number": a.sequence_number,
                "event_type": a.event_type,
                "case_id": str(a.case_id) if a.case_id else None,
                "timestamp": a.timestamp.isoformat(),
            }
            for a in recent_activity
        ],
        "system_status": {
            "audit_chain_valid": bool(audit_integrity["valid"]),
            "audit_events_verified": audit_integrity["checked_events"],
            "gemini_configured": settings.gemini_configured,
            "ai_provider_mode": settings.ai_provider_mode,
            "gemini_model": settings.gemini_model,
        },
    }


@router.get("/calibration")
def get_calibration_analytics(
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return compute_calibration_report(db, organization_id=auth.organization_id, persist_snapshot=False)


@router.get("/error-attribution")
def get_error_attribution_analytics(
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return summarize_error_attributions(db, auth.organization_id)
