"""Versioned policy management routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.database.session import get_db
from backend.dependencies import AuthContext, get_current_auth
from backend.models.decision import PolicyVersion
from backend.policy.versioning import create_policy_draft, publish_policy_version
from backend.schemas import PolicyCreateRequest, PolicyResponse

router = APIRouter(prefix="/policies", tags=["Policies"])


@router.get("", response_model=list[PolicyResponse])
def list_policies(
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[PolicyResponse]:
    policies = db.scalars(
        select(PolicyVersion)
        .where(PolicyVersion.organization_id == auth.organization_id)
        .order_by(PolicyVersion.policy_key.asc(), PolicyVersion.version_number.desc())
    ).all()
    return [PolicyResponse.model_validate(p) for p in policies]


@router.post("", response_model=PolicyResponse, status_code=status.HTTP_201_CREATED)
def create_policy(
    body: PolicyCreateRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> PolicyResponse:
    try:
        policy = create_policy_draft(
            db,
            organization_id=auth.organization_id,
            policy_key=body.policy_key.strip(),
            name=body.name.strip(),
            description=body.description,
            rules_json=body.rules_json,
            actor_id=auth.user_id,
            is_default=body.is_default,
        )
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid policy schema: {exc.errors()}",
        ) from exc
    return PolicyResponse.model_validate(policy)


@router.post("/{policy_id}/publish", response_model=PolicyResponse)
def publish_policy(
    policy_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> PolicyResponse:
    policy = db.scalar(
        select(PolicyVersion).where(
            PolicyVersion.id == policy_id,
            PolicyVersion.organization_id == auth.organization_id,
        )
    )
    if not policy:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Policy version not found")

    try:
        published = publish_policy_version(db, policy=policy, actor_id=auth.user_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

    return PolicyResponse.model_validate(published)
