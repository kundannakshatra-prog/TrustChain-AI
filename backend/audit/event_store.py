"""Append-only audit event store."""

from typing import Any
import uuid

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from backend.audit.integrity import GENESIS_HASH, compute_audit_event_hash, verify_audit_chain
from backend.database.base import utcnow
from backend.models.audit import AuditEvent


def append_audit_event(
    db: Session,
    *,
    organization_id: uuid.UUID,
    event_type: str,
    event_payload: dict[str, Any],
    case_id: uuid.UUID | None = None,
    actor_id: uuid.UUID | None = None,
) -> AuditEvent:
    """Append a new hash-linked audit event for the organization."""
    latest = db.scalar(
        select(AuditEvent)
        .where(AuditEvent.organization_id == organization_id)
        .order_by(desc(AuditEvent.sequence_number))
        .limit(1)
    )
    next_seq = (latest.sequence_number + 1) if latest else 1
    prev_hash = latest.current_event_hash if latest else GENESIS_HASH

    event_id = uuid.uuid4()
    ts = utcnow()
    current_hash = compute_audit_event_hash(
        event_id=event_id,
        organization_id=organization_id,
        case_id=case_id,
        sequence_number=next_seq,
        event_type=event_type,
        event_payload=event_payload,
        timestamp=ts,
        previous_event_hash=prev_hash,
    )

    event = AuditEvent(
        id=event_id,
        organization_id=organization_id,
        case_id=case_id,
        actor_id=actor_id,
        sequence_number=next_seq,
        event_type=event_type,
        event_payload=event_payload,
        timestamp=ts,
        previous_event_hash=prev_hash,
        current_event_hash=current_hash,
    )
    db.add(event)
    db.flush()
    return event


def verify_organization_audit_chain(db: Session, organization_id: uuid.UUID) -> dict[str, Any]:
    """Verify the entire audit event chain for an organization."""
    events = list(
        db.scalars(
            select(AuditEvent)
            .where(AuditEvent.organization_id == organization_id)
            .order_by(AuditEvent.sequence_number.asc())
        ).all()
    )
    return verify_audit_chain(events)
