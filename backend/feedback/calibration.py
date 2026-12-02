"""Sample-size-gated confidence calibration analytics.

NEVER fabricates calibrated probabilities when observed outcome samples are insufficient.
NEVER automatically mutates policies or model behavior from observed outcomes.
"""

from typing import Any
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.decisions.uncertainty import (
    MINIMUM_CALIBRATION_SAMPLES,
    PRELIMINARY_CALIBRATION_SAMPLES,
)
from backend.models.decision import DecisionRun
from backend.models.feedback import CalibrationRecord, Outcome


def _outcome_is_positive_event(actual_outcome: str) -> float:
    return 1.0 if actual_outcome in {"APPROVED_AND_PERFORMING", "REJECTED_FALSE_POSITIVE"} else 0.0


def compute_calibration_report(
    db: Session,
    *,
    organization_id: uuid.UUID,
    persist_snapshot: bool = False,
) -> dict[str, Any]:
    """Compute calibration metrics strictly gated by labelled sample size."""
    rows = db.execute(
        select(Outcome, DecisionRun)
        .join(DecisionRun, Outcome.decision_run_id == DecisionRun.id)
        .where(Outcome.organization_id == organization_id)
        .order_by(Outcome.verification_timestamp.asc())
    ).all()

    sample_size = len(rows)
    simulated_count = sum(1 for outcome, _ in rows if outcome.is_simulated)
    discrepancy_count = sum(1 for outcome, _ in rows if outcome.discrepancy_detected)

    predicted_vs_observed: list[dict[str, Any]] = []
    for outcome, decision in rows:
        predicted_vs_observed.append(
            {
                "outcome_id": str(outcome.id),
                "decision_id": str(decision.id),
                "predicted_state": outcome.predicted_outcome,
                "actual_outcome": outcome.actual_outcome,
                "discrepancy_detected": outcome.discrepancy_detected,
                "is_simulated": outcome.is_simulated,
                "verification_timestamp": outcome.verification_timestamp.isoformat(),
            }
        )

    if sample_size < PRELIMINARY_CALIBRATION_SAMPLES:
        status = "INSUFFICIENT_DATA"
        agreement_rate = None
        brier_score = None
        ece = None
        bins: list[dict[str, Any]] = []
        limitation = (
            f"Only {sample_size} labelled outcome(s) recorded (minimum {PRELIMINARY_CALIBRATION_SAMPLES} for "
            f"preliminary metrics, {MINIMUM_CALIBRATION_SAMPLES} for statistically supported calibration). "
            "Reliability metrics are intentionally withheld to avoid fabricated confidence estimates."
        )
    else:
        status = "CALIBRATED" if sample_size >= MINIMUM_CALIBRATION_SAMPLES else "PRELIMINARY"
        agreement_rate = round((sample_size - discrepancy_count) / sample_size, 4)

        # Compute Brier score & 5-bin ECE using mean extraction confidence as uncalibrated proxy
        scored_pairs: list[tuple[float, float]] = []
        for outcome, decision in rows:
            ext = (decision.uncertainty_json or {}).get("extraction_confidence", {})
            p = ext.get("mean")
            if isinstance(p, (int, float)):
                scored_pairs.append((float(p), _outcome_is_positive_event(outcome.actual_outcome)))

        if scored_pairs:
            brier_score = round(sum((p - y) ** 2 for p, y in scored_pairs) / len(scored_pairs), 4)
            bins = []
            ece_acc = 0.0
            for b in range(5):
                lo, hi = b * 0.2, (b + 1) * 0.2
                in_bin = [(p, y) for p, y in scored_pairs if (lo <= p < hi or (b == 4 and p == 1.0))]
                if in_bin:
                    avg_p = sum(p for p, _ in in_bin) / len(in_bin)
                    avg_y = sum(y for _, y in in_bin) / len(in_bin)
                    ece_acc += (len(in_bin) / len(scored_pairs)) * abs(avg_p - avg_y)
                    bins.append(
                        {
                            "bin": f"{int(lo * 100)}-{int(hi * 100)}%",
                            "count": len(in_bin),
                            "mean_predicted": round(avg_p, 4),
                            "observed_rate": round(avg_y, 4),
                        }
                    )
            ece = round(ece_acc, 4)
        else:
            brier_score = None
            ece = None
            bins = []

        limitation = (
            "Preliminary calibration metrics based on fewer than 30 samples; interpret with caution."
            if status == "PRELIMINARY"
            else "Calibration metrics reflect historical labelled outcomes and do not auto-modify policies."
        )

    report = {
        "sample_size": sample_size,
        "simulated_sample_count": simulated_count,
        "minimum_required_samples": MINIMUM_CALIBRATION_SAMPLES,
        "preliminary_threshold_samples": PRELIMINARY_CALIBRATION_SAMPLES,
        "calibration_status": status,
        "statistically_supported": sample_size >= MINIMUM_CALIBRATION_SAMPLES,
        "discrepancy_count": discrepancy_count,
        "agreement_rate": agreement_rate,
        "brier_score": brier_score,
        "expected_calibration_error": ece,
        "reliability_bins": bins,
        "predicted_vs_observed": predicted_vs_observed[-50:],
        "limitation_notice": limitation,
    }

    if persist_snapshot:
        rec = CalibrationRecord(
            organization_id=organization_id,
            sample_size=sample_size,
            minimum_required_samples=MINIMUM_CALIBRATION_SAMPLES,
            calibration_status=status,
            agreement_rate=agreement_rate,
            brier_score=brier_score,
            expected_calibration_error=ece,
            metrics_json={"reliability_bins": bins, "simulated_sample_count": simulated_count},
        )
        db.add(rec)
        db.commit()

    return report
