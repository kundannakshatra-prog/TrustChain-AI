"""Multi-dimensional uncertainty assessment without fabricated composite probabilities."""

from typing import Any
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.models.evidence import Conflict, EvidenceItem, MissingRequirement
from backend.models.feedback import Outcome

MINIMUM_CALIBRATION_SAMPLES = 30
PRELIMINARY_CALIBRATION_SAMPLES = 10


def compute_uncertainty_indicators(
    db: Session,
    *,
    organization_id: uuid.UUID,
    evidence_items: list[EvidenceItem],
    conflicts: list[Conflict],
    missing_requirements: list[MissingRequirement],
    completeness_ratio: float,
) -> dict[str, Any]:
    """Compute independent uncertainty dimensions without collapsing into an uncalibrated probability."""
    # 1. Extraction confidence
    confidences = [item.extraction_confidence for item in evidence_items]
    mean_conf = round(sum(confidences) / len(confidences), 4) if confidences else None
    min_conf = round(min(confidences), 4) if confidences else None

    # 2. Evidence completeness
    missing_count = len(missing_requirements)

    # 3. Source reliability
    total_ev = len(evidence_items)
    verified_count = sum(1 for i in evidence_items if i.verification_status == "VERIFIED")
    manual_count = sum(1 for i in evidence_items if i.is_manual)
    ambiguous_count = sum(1 for i in evidence_items if i.ambiguity_status != "CLEAR")
    verified_ratio = round(verified_count / total_ev, 4) if total_ev else 0.0

    # 4. Conflict severity
    open_conflicts = [c for c in conflicts if c.status in {"OPEN", "UNDER_REVIEW"}]
    severity_rank = {"NONE": 0, "LOW": 1, "MEDIUM": 2, "HIGH": 3, "CRITICAL": 4}
    max_sev = "NONE"
    for c in open_conflicts:
        if severity_rank.get(c.severity, 0) > severity_rank[max_sev]:
            max_sev = c.severity

    # 5. Outcome calibration status (sample-size gated)
    sample_size = (
        db.scalar(
            select(func.count(Outcome.id)).where(Outcome.organization_id == organization_id)
        )
        or 0
    )
    if sample_size >= MINIMUM_CALIBRATION_SAMPLES:
        cal_status = "CALIBRATED"
    elif sample_size >= PRELIMINARY_CALIBRATION_SAMPLES:
        cal_status = "PRELIMINARY"
    else:
        cal_status = "INSUFFICIENT_DATA"

    return {
        "extraction_confidence": {
            "mean": mean_conf,
            "min": min_conf,
            "evidence_count": total_ev,
            "ambiguous_count": ambiguous_count,
        },
        "evidence_completeness": {
            "ratio": completeness_ratio,
            "missing_or_incomplete_count": missing_count,
        },
        "source_reliability": {
            "verified_ratio": verified_ratio,
            "verified_count": verified_count,
            "manual_entry_count": manual_count,
            "total_evidence": total_ev,
        },
        "conflict_severity": {
            "open_conflict_count": len(open_conflicts),
            "highest_severity": max_sev,
        },
        "outcome_calibration": {
            "sample_size": int(sample_size),
            "minimum_required_samples": MINIMUM_CALIBRATION_SAMPLES,
            "status": cal_status,
            "statistical_probability_available": sample_size >= MINIMUM_CALIBRATION_SAMPLES,
        },
        "methodology_note": (
            "Dimensions are reported independently and are NOT combined into a composite probability "
            "without validated outcome calibration."
        ),
    }
