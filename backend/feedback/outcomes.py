"""Outcome feedback recording without ever mutating original decisions."""

from datetime import datetime
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.audit.event_store import append_audit_event
from backend.database.base import utcnow
from backend.models.decision import DecisionRun
from backend.models.feedback import Outcome

VALID_ACTUAL_OUTCOMES = {
    "APPROVED_AND_PERFORMING",
    "APPROVED_WITH_DEFAULT",
    "REJECTED_CONFIRMED_RISK",
    "REJECTED_FALSE_POSITIVE",
    "WITHDRAWN",
    "FRAUD_CONFIRMED",
    "INCOME_DISCREPANCY_CONFIRMED",
}


def _detect_discrepancy(predicted_state: str, actual_outcome: str) -> bool:
    """Compare original decision state against observed actual outcome."""
    if predicted_state == "APPROVAL_ELIGIBLE" and actual_outcome in {
        "APPROVED_WITH_DEFAULT",
        "FRAUD_CONFIRMED",
        "INCOME_DISCREPANCY_CONFIRMED",
        "REJECTED_CONFIRMED_RISK",
    }:
        return True
    if predicted_state in {"INELIGIBLE", "INSUFFICIENT_EVIDENCE"} and actual_outcome in {
        "APPROVED_AND_PERFORMING",
        "REJECTED_FALSE_POSITIVE",
    }:
        return True
    return False


def record_outcome(
    db: Session,
    *,
    organization_id: uuid.UUID,
    decision_run_id: uuid.UUID,
    actual_outcome: str,
    verification_source: str,
    verification_timestamp: datetime | None = None,
    reviewer_id: uuid.UUID | None = None,
    notes: str | None = None,
    is_simulated: bool = False,
) -> Outcome:
    """Append an Outcome record referencing a DecisionRun without modifying the decision."""
    decision = db.scalar(
        select(DecisionRun).where(
            DecisionRun.id == decision_run_id,
            DecisionRun.organization_id == organization_id,
        )
    )
    if not decision:
        raise ValueError("Decision run not found")

    if actual_outcome not in VALID_ACTUAL_OUTCOMES:
        raise ValueError(f"Unsupported actual_outcome: {actual_outcome}")

    discrepancy = _detect_discrepancy(decision.decision_state, actual_outcome)
    outcome = Outcome(
        organization_id=organization_id,
        decision_run_id=decision.id,
        actual_outcome=actual_outcome,
        predicted_outcome=decision.decision_state,
        discrepancy_detected=discrepancy,
        verification_source=verification_source,
        verification_timestamp=verification_timestamp or utcnow(),
        reviewer_id=reviewer_id,
        notes=notes,
        is_simulated=is_simulated,
    )
    db.add(outcome)
    db.flush()

    append_audit_event(
        db,
        organization_id=organization_id,
        case_id=decision.case_id,
        actor_id=reviewer_id,
        event_type="OUTCOME_RECORDED",
        event_payload={
            "outcome_id": str(outcome.id),
            "decision_run_id": str(decision.id),
            "predicted_outcome": outcome.predicted_outcome,
            "actual_outcome": outcome.actual_outcome,
            "discrepancy_detected": discrepancy,
            "is_simulated": is_simulated,
        },
    )
    db.commit()
    db.refresh(outcome)
    return outcome
