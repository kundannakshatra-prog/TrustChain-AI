"""Case management routes with strict organization isolation."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from backend.audit.event_store import append_audit_event
from backend.database.session import get_db
from backend.dependencies import AuthContext, get_current_auth
from backend.models.case import Case
from backend.schemas import CaseCreateRequest, CaseResponse, CaseUpdateRequest, PaginatedResponse

router = APIRouter(prefix="/cases", tags=["Cases"])


@router.post("", response_model=CaseResponse, status_code=status.HTTP_201_CREATED)
def create_case(
    body: CaseCreateRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> CaseResponse:
    case = Case(
        organization_id=auth.organization_id,
        created_by_id=auth.user_id,
        reference_code=body.reference_code.strip(),
        applicant_name=body.applicant_name.strip(),
        loan_purpose=body.loan_purpose.strip(),
        requested_amount=body.requested_amount,
        currency=body.currency.upper(),
        status="OPEN",
        notes=body.notes,
    )
    db.add(case)
    db.flush()

    append_audit_event(
        db,
        organization_id=auth.organization_id,
        case_id=case.id,
        actor_id=auth.user_id,
        event_type="CASE_CREATED",
        event_payload={
            "case_id": str(case.id),
            "reference_code": case.reference_code,
            "requested_amount": str(case.requested_amount),
            "currency": case.currency,
        },
    )
    db.commit()
    db.refresh(case)
    return CaseResponse.model_validate(case)


@router.get("", response_model=PaginatedResponse)
def list_cases(
    search: str | None = Query(default=None, max_length=120),
    status_filter: str | None = Query(default=None, alias="status", max_length=50),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> PaginatedResponse:
    stmt = select(Case).where(Case.organization_id == auth.organization_id)
    count_stmt = select(func.count(Case.id)).where(Case.organization_id == auth.organization_id)

    if search:
        like = f"%{search.strip()}%"
        cond = or_(Case.applicant_name.ilike(like), Case.reference_code.ilike(like), Case.loan_purpose.ilike(like))
        stmt = stmt.where(cond)
        count_stmt = count_stmt.where(cond)

    if status_filter:
        stmt = stmt.where(Case.status == status_filter)
        count_stmt = count_stmt.where(Case.status == status_filter)

    total = db.scalar(count_stmt) or 0
    rows = db.scalars(
        stmt.order_by(Case.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    return PaginatedResponse(
        items=[CaseResponse.model_validate(c).model_dump() for c in rows],
        total=int(total),
        page=page,
        page_size=page_size,
    )


@router.get("/{case_id}", response_model=CaseResponse)
def get_case(
    case_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> CaseResponse:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")
    return CaseResponse.model_validate(case)


@router.patch("/{case_id}", response_model=CaseResponse)
def update_case(
    case_id: uuid.UUID,
    body: CaseUpdateRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> CaseResponse:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    updates = body.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(case, k, v)

    append_audit_event(
        db,
        organization_id=auth.organization_id,
        case_id=case.id,
        actor_id=auth.user_id,
        event_type="CASE_UPDATED",
        event_payload={"case_id": str(case.id), "updated_fields": sorted(updates.keys())},
    )
    db.commit()
    db.refresh(case)
    return CaseResponse.model_validate(case)
