"""Decision execution, trace retrieval, and integrity verification routes."""

from typing import Any
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.audit.event_store import verify_organization_audit_chain
from backend.audit.integrity import canonical_hash
from backend.database.session import get_db
from backend.decisions.orchestrator import execute_decision_pipeline
from backend.dependencies import AuthContext, get_current_auth
from backend.models.decision import DecisionRun, DecisionTrace
from backend.schemas import DecisionExecuteRequest, DecisionResponse, DecisionTraceResponse

router = APIRouter(tags=["Decisions"])


@router.post("/cases/{case_id}/decisions", response_model=DecisionResponse, status_code=status.HTTP_201_CREATED)
def execute_decision(
    case_id: uuid.UUID,
    body: DecisionExecuteRequest | None = None,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> DecisionResponse:
    try:
        decision = execute_decision_pipeline(
            db,
            organization_id=auth.organization_id,
            case_id=case_id,
            policy_version_id=body.policy_version_id if body else None,
            actor_id=auth.user_id,
        )
    except ValueError as exc:
        msg = str(exc)
        code = status.HTTP_404_NOT_FOUND if "not found" in msg.lower() else status.HTTP_400_BAD_REQUEST
        raise HTTPException(status_code=code, detail=msg) from exc

    return DecisionResponse.model_validate(decision)


@router.get("/cases/{case_id}/decisions", response_model=list[DecisionResponse])
def list_case_decisions(
    case_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[DecisionResponse]:
    rows = db.scalars(
        select(DecisionRun)
        .where(DecisionRun.case_id == case_id, DecisionRun.organization_id == auth.organization_id)
        .order_by(DecisionRun.created_at.desc())
    ).all()
    return [DecisionResponse.model_validate(d) for d in rows]


@router.get("/decisions/{decision_id}", response_model=DecisionResponse)
def get_decision(
    decision_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> DecisionResponse:
    decision = db.scalar(
        select(DecisionRun).where(
            DecisionRun.id == decision_id,
            DecisionRun.organization_id == auth.organization_id,
        )
    )
    if not decision:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Decision not found")
    return DecisionResponse.model_validate(decision)


@router.get("/decisions/{decision_id}/trace", response_model=DecisionTraceResponse)
def get_decision_trace(
    decision_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> DecisionTraceResponse:
    trace = db.scalar(
        select(DecisionTrace).where(
            DecisionTrace.decision_run_id == decision_id,
            DecisionTrace.organization_id == auth.organization_id,
        )
    )
    if not trace:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Decision trace not found")
    return DecisionTraceResponse.model_validate(trace)


@router.get("/decisions/{decision_id}/integrity")
def verify_decision_integrity(
    decision_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    decision = db.scalar(
        select(DecisionRun)
        .options(selectinload(DecisionRun.trace))
        .where(
            DecisionRun.id == decision_id,
            DecisionRun.organization_id == auth.organization_id,
        )
    )
    if not decision or not decision.trace:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Decision or trace not found")

    recomputed_trace_hash = canonical_hash(decision.trace.trace_payload)
    trace_valid = recomputed_trace_hash == decision.trace.trace_hash
    chain_result = verify_organization_audit_chain(db, auth.organization_id)

    return {
        "decision_id": str(decision.id),
        "trace_hash": decision.trace.trace_hash,
        "recomputed_trace_hash": recomputed_trace_hash,
        "trace_integrity_valid": trace_valid,
        "audit_chain": chain_result,
        "overall_valid": trace_valid and bool(chain_result["valid"]),
    }
