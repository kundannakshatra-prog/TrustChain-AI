"""Error attribution taxonomy and aggregation."""

from typing import Any
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.audit.event_store import append_audit_event
from backend.models.feedback import ErrorAttribution, Outcome

ERROR_ATTRIBUTION_CATEGORIES = (
    "EXTRACTION_ERROR",
    "SOURCE_QUALITY_ERROR",
    "MISSING_EVIDENCE",
    "CONFLICT_MISSED",
    "POLICY_ERROR",
    "HUMAN_REVIEW_ERROR",
    "UNKNOWN",
)


def create_error_attribution(
    db: Session,
    *,
    organization_id: uuid.UUID,
    outcome_id: uuid.UUID,
    category: str,
    description: str,
    related_evidence_id: uuid.UUID | None = None,
    related_conflict_id: uuid.UUID | None = None,
    actor_id: uuid.UUID | None = None,
) -> ErrorAttribution:
    if category not in ERROR_ATTRIBUTION_CATEGORIES:
        raise ValueError(f"Invalid error attribution category: {category}")

    outcome = db.scalar(
        select(Outcome).where(
            Outcome.id == outcome_id,
            Outcome.organization_id == organization_id,
        )
    )
    if not outcome:
        raise ValueError("Outcome not found")

    attr = ErrorAttribution(
        organization_id=organization_id,
        outcome_id=outcome.id,
        category=category,
        description=description,
        related_evidence_id=related_evidence_id,
        related_conflict_id=related_conflict_id,
        attributed_by_id=actor_id,
    )
    db.add(attr)
    db.flush()

    append_audit_event(
        db,
        organization_id=organization_id,
        actor_id=actor_id,
        event_type="ERROR_ATTRIBUTED",
        event_payload={
            "attribution_id": str(attr.id),
            "outcome_id": str(outcome.id),
            "category": category,
        },
    )
    db.commit()
    db.refresh(attr)
    return attr


def summarize_error_attributions(db: Session, organization_id: uuid.UUID) -> dict[str, Any]:
    rows = db.execute(
        select(ErrorAttribution.category, func.count(ErrorAttribution.id))
        .where(ErrorAttribution.organization_id == organization_id)
        .group_by(ErrorAttribution.category)
    ).all()

    counts = {cat: 0 for cat in ERROR_ATTRIBUTION_CATEGORIES}
    total = 0
    for cat, cnt in rows:
        counts[cat] = int(cnt)
        total += int(cnt)

    return {
        "total_attributions": total,
        "by_category": [
            {
                "category": cat,
                "count": counts[cat],
                "share": round(counts[cat] / total, 4) if total > 0 else 0.0,
            }
            for cat in ERROR_ATTRIBUTION_CATEGORIES
        ],
    }
