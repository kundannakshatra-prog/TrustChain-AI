"""FastAPI dependencies for authentication, tenant scoping, storage, and rate limiting."""

from dataclasses import dataclass
import uuid

from fastapi import Cookie, Depends, Header, HTTPException, Request, status
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.config import Settings, get_settings
from backend.database.session import get_db
from backend.models.organization import Organization, User
from backend.security import decode_access_token, rate_limiter
from backend.storage.interface import StorageBackend
from backend.storage.local import LocalStorageBackend


@dataclass(frozen=True)
class AuthContext:
    user: User
    organization: Organization
    organization_id: uuid.UUID
    user_id: uuid.UUID


def get_storage(settings: Settings = Depends(get_settings)) -> StorageBackend:
    return LocalStorageBackend(settings.storage_dir)


def enforce_rate_limit(bucket: str, limit_override: int | None = None):
    def _dep(request: Request, settings: Settings = Depends(get_settings)) -> None:
        if settings.app_env == "test":
            return
        client_host = request.client.host if request.client else "unknown"
        limit = limit_override or (
            settings.rate_limit_auth_per_minute if bucket == "auth" else settings.rate_limit_api_per_minute
        )
        if not rate_limiter.check(f"{bucket}:{client_host}", limit=limit, window_seconds=60):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please retry shortly.",
            )

    return _dep


def get_current_auth(
    request: Request,
    authorization: str | None = Header(default=None),
    access_token_cookie: str | None = Cookie(default=None, alias="tc_access_token"),
    csrf_cookie: str | None = Cookie(default=None, alias="tc_csrf_token"),
    x_csrf_token: str | None = Header(default=None, alias="X-CSRF-Token"),
    db: Session = Depends(get_db),
) -> AuthContext:
    """Authenticate via Bearer header or HttpOnly cookie (with CSRF double-submit check)."""
    token: str | None = None
    used_cookie = False

    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    elif access_token_cookie:
        token = access_token_cookie
        used_cookie = True

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Enforce CSRF double-submit verification on state-changing requests authenticated via cookie
    if used_cookie and request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        if not csrf_cookie or not x_csrf_token or csrf_cookie != x_csrf_token:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF token validation failed",
            )

    try:
        payload = decode_access_token(token)
        user_id = uuid.UUID(payload["sub"])
        org_id = uuid.UUID(payload["org_id"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    user = db.scalar(
        select(User).where(
            User.id == user_id,
            User.organization_id == org_id,
            User.is_active.is_(True),
        )
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account unavailable")

    org = db.scalar(select(Organization).where(Organization.id == org_id, Organization.is_active.is_(True)))
    if not org:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Organization inactive")

    return AuthContext(user=user, organization=org, organization_id=org.id, user_id=user.id)
