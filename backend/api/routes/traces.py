"""Audit event explorer and hash-chain verification routes."""

from typing import Any
import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.audit.event_store import verify_organization_audit_chain
from backend.database.session import get_db
from backend.dependencies import AuthContext, get_current_auth
from backend.models.audit import AuditEvent

router = APIRouter(prefix="/audit", tags=["Audit & Integrity"])


@router.get("/events")
def list_audit_events(
    case_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(AuditEvent).where(AuditEvent.organization_id == auth.organization_id)
    if case_id is not None:
        stmt = stmt.where(AuditEvent.case_id == case_id)
    events = db.scalars(stmt.order_by(AuditEvent.sequence_number.desc()).limit(limit)).all()
    chain = verify_organization_audit_chain(db, auth.organization_id)

    return {
        "chain_verification": chain,
        "events": [
            {
                "id": str(e.id),
                "sequence_number": e.sequence_number,
                "case_id": str(e.case_id) if e.case_id else None,
                "actor_id": str(e.actor_id) if e.actor_id else None,
                "event_type": e.event_type,
                "event_payload": e.event_payload,
                "timestamp": e.timestamp.isoformat(),
                "previous_event_hash": e.previous_event_hash,
                "current_event_hash": e.current_event_hash,
            }
            for e in events
        ],
    }


@router.get("/verify")
def verify_audit_log(
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    return verify_organization_audit_chain(db, auth.organization_id)
