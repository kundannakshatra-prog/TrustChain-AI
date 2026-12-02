"""Canonical serialization and hash-chain integrity verification.

Security note:
Hash chaining detects post-hoc tampering of recorded audit events within the
chain, but does NOT by itself provide externally anchored immutability.
"""

from datetime import datetime, timezone
from decimal import Decimal
import hashlib
import json
from typing import Any
import uuid

GENESIS_HASH = "0" * 64


def _json_default(obj: Any) -> Any:
    if isinstance(obj, datetime):
        dt = obj if obj.tzinfo is not None else obj.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    if isinstance(obj, uuid.UUID):
        return str(obj)
    if isinstance(obj, Decimal):
        return str(obj)
    raise TypeError(f"Object of type {type(obj).__name__} is not JSON serializable")


def canonical_serialize(data: Any) -> str:
    """Serialize arbitrary JSON-compatible data deterministically."""
    return json.dumps(data, sort_keys=True, separators=(",", ":"), default=_json_default, ensure_ascii=True)


def canonical_hash(data: Any) -> str:
    """Compute SHA-256 hex digest of canonical JSON representation."""
    return hashlib.sha256(canonical_serialize(data).encode("utf-8")).hexdigest()


def compute_audit_event_hash(
    *,
    event_id: uuid.UUID | str,
    organization_id: uuid.UUID | str,
    case_id: uuid.UUID | str | None,
    sequence_number: int,
    event_type: str,
    event_payload: dict[str, Any],
    timestamp: datetime,
    previous_event_hash: str,
) -> str:
    """Compute deterministic SHA-256 hash for an audit event."""
    dt = timestamp if timestamp.tzinfo is not None else timestamp.replace(tzinfo=timezone.utc)
    canonical_record = {
        "event_id": str(event_id),
        "organization_id": str(organization_id),
        "case_id": str(case_id) if case_id is not None else None,
        "sequence_number": sequence_number,
        "event_type": event_type,
        "event_payload": event_payload,
        "timestamp": dt.astimezone(timezone.utc).isoformat(),
        "previous_event_hash": previous_event_hash,
    }
    return canonical_hash(canonical_record)


def verify_audit_chain(events: list[Any]) -> dict[str, Any]:
    """Verify hash-chain continuity and event digests across ordered AuditEvents."""
    if not events:
        return {
            "valid": True,
            "checked_events": 0,
            "broken_at_sequence": None,
            "failure_reason": None,
            "limitation_note": (
                "Hash chaining detects tampering within the local log sequence but does not "
                "provide externally anchored immutability."
            ),
        }

    ordered = sorted(events, key=lambda e: e.sequence_number)
    expected_prev = GENESIS_HASH

    for idx, ev in enumerate(ordered):
        if ev.sequence_number != idx + 1:
            return {
                "valid": False,
                "checked_events": idx + 1,
                "broken_at_sequence": ev.sequence_number,
                "failure_reason": f"Sequence gap: expected {idx + 1}, found {ev.sequence_number}",
                "limitation_note": (
                    "Hash chaining detects tampering within the local log sequence but does not "
                    "provide externally anchored immutability."
                ),
            }
        if ev.previous_event_hash != expected_prev:
            return {
                "valid": False,
                "checked_events": idx + 1,
                "broken_at_sequence": ev.sequence_number,
                "failure_reason": "Previous event hash mismatch",
                "limitation_note": (
                    "Hash chaining detects tampering within the local log sequence but does not "
                    "provide externally anchored immutability."
                ),
            }
        recomputed = compute_audit_event_hash(
            event_id=ev.id,
            organization_id=ev.organization_id,
            case_id=ev.case_id,
            sequence_number=ev.sequence_number,
            event_type=ev.event_type,
            event_payload=ev.event_payload,
            timestamp=ev.timestamp,
            previous_event_hash=ev.previous_event_hash,
        )
        if recomputed != ev.current_event_hash:
            return {
                "valid": False,
                "checked_events": idx + 1,
                "broken_at_sequence": ev.sequence_number,
                "failure_reason": "Event payload or metadata hash mismatch (tampering detected)",
                "limitation_note": (
                    "Hash chaining detects tampering within the local log sequence but does not "
                    "provide externally anchored immutability."
                ),
            }
        expected_prev = ev.current_event_hash

    return {
        "valid": True,
        "checked_events": len(ordered),
        "broken_at_sequence": None,
        "failure_reason": None,
        "latest_hash": expected_prev,
        "limitation_note": (
            "Hash chaining detects tampering within the local log sequence but does not "
            "provide externally anchored immutability."
        ),
    }
