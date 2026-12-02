"""Authentication routes."""

import secrets

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.audit.event_store import append_audit_event
from backend.config import Settings, get_settings
from backend.database.session import get_db
from backend.dependencies import AuthContext, enforce_rate_limit, get_current_auth
from backend.models.organization import Organization, User
from backend.schemas import LoginRequest, LoginResponse, UserResponse
from backend.security import create_access_token, verify_password

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=LoginResponse, dependencies=[Depends(enforce_rate_limit("auth"))])
def login(
    body: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> LoginResponse:
    user = db.scalar(select(User).where(User.email == body.email.lower(), User.is_active.is_(True)))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    org = db.scalar(select(Organization).where(Organization.id == user.organization_id))
    if not org or not org.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Organization inactive")

    token, expires_in = create_access_token(
        user_id=user.id,
        organization_id=org.id,
        email=user.email,
        role=user.role,
    )
    csrf_token = secrets.token_urlsafe(32)

    response.set_cookie(
        key="tc_access_token",
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=expires_in,
    )
    response.set_cookie(
        key="tc_csrf_token",
        value=csrf_token,
        httponly=False,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=expires_in,
    )

    append_audit_event(
        db,
        organization_id=org.id,
        actor_id=user.id,
        event_type="USER_LOGIN",
        event_payload={"user_email": user.email, "role": user.role},
    )
    db.commit()

    return LoginResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse(
            id=user.id,
            organization_id=user.organization_id,
            email=user.email,
            full_name=user.full_name,
            role=user.role,
            organization_name=org.name,
        ),
    )


@router.get("/me", response_model=UserResponse)
def get_me(auth: AuthContext = Depends(get_current_auth)) -> UserResponse:
    return UserResponse(
        id=auth.user.id,
        organization_id=auth.user.organization_id,
        email=auth.user.email,
        full_name=auth.user.full_name,
        role=auth.user.role,
        organization_name=auth.organization.name,
    )


@router.post("/logout")
def logout(response: Response) -> dict[str, str]:
    response.delete_cookie("tc_access_token")
    response.delete_cookie("tc_csrf_token")
    return {"status": "logged_out"}
