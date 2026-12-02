"""Outcome feedback and error attribution routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from backend.database.session import get_db
from backend.dependencies import AuthContext, get_current_auth
from backend.feedback.attribution import create_error_attribution
from backend.feedback.outcomes import record_outcome
from backend.models.decision import DecisionRun
from backend.models.feedback import Outcome
from backend.schemas import OutcomeCreateRequest, OutcomeResponse

router = APIRouter(tags=["Outcomes & Feedback"])


@router.post("/decisions/{decision_id}/outcomes", response_model=OutcomeResponse, status_code=status.HTTP_201_CREATED)
def create_decision_outcome(
    decision_id: uuid.UUID,
    body: OutcomeCreateRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> OutcomeResponse:
    try:
        outcome = record_outcome(
            db,
            organization_id=auth.organization_id,
            decision_run_id=decision_id,
            actual_outcome=body.actual_outcome,
            verification_source=body.verification_source,
            verification_timestamp=body.verification_timestamp,
            reviewer_id=auth.user_id,
            notes=body.notes,
            is_simulated=body.is_simulated,
        )
        if body.error_attribution_category:
            create_error_attribution(
                db,
                organization_id=auth.organization_id,
                outcome_id=outcome.id,
                category=body.error_attribution_category,
                description=body.error_attribution_description or "Attributed during outcome review.",
                actor_id=auth.user_id,
            )
    except ValueError as exc:
        msg = str(exc)
        code = status.HTTP_404_NOT_FOUND if "not found" in msg.lower() else status.HTTP_400_BAD_REQUEST
        raise HTTPException(status_code=code, detail=msg) from exc

    loaded = db.scalar(
        select(Outcome).options(selectinload(Outcome.attributions)).where(Outcome.id == outcome.id)
    )
    return OutcomeResponse.model_validate(loaded)


@router.get("/decisions/{decision_id}/outcomes", response_model=list[OutcomeResponse])
def list_decision_outcomes(
    decision_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[OutcomeResponse]:
    decision = db.scalar(
        select(DecisionRun).where(
            DecisionRun.id == decision_id,
            DecisionRun.organization_id == auth.organization_id,
        )
    )
    if not decision:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Decision not found")

    rows = db.scalars(
        select(Outcome)
        .options(selectinload(Outcome.attributions))
        .where(
            Outcome.decision_run_id == decision.id,
            Outcome.organization_id == auth.organization_id,
        )
        .order_by(Outcome.created_at.desc())
    ).all()
    return [OutcomeResponse.model_validate(o) for o in rows]


@router.get("/outcomes", response_model=list[OutcomeResponse])
def list_organization_outcomes(
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[OutcomeResponse]:
    rows = db.scalars(
        select(Outcome)
        .options(selectinload(Outcome.attributions))
        .where(Outcome.organization_id == auth.organization_id)
        .order_by(Outcome.created_at.desc())
        .limit(100)
    ).all()
    return [OutcomeResponse.model_validate(o) for o in rows]
