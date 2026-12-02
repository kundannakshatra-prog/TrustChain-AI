"""Document upload, retrieval, and evidence extraction routes."""

import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.ai.extraction import extract_document_evidence
from backend.audit.event_store import append_audit_event
from backend.config import Settings, get_settings
from backend.database.session import get_db
from backend.dependencies import AuthContext, get_current_auth, get_storage
from backend.evidence.ingestion import DocumentValidationError, validate_upload_file
from backend.models.case import Case, Document
from backend.schemas import DocumentResponse, EvidenceResponse
from backend.storage.interface import StorageBackend
from backend.storage.local import sanitize_filename

router = APIRouter(tags=["Documents"])


@router.post("/cases/{case_id}/documents", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    case_id: uuid.UUID,
    file: UploadFile = File(...),
    document_type: str = Form(default="supporting_document"),
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
    storage: StorageBackend = Depends(get_storage),
    settings: Settings = Depends(get_settings),
) -> DocumentResponse:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    content = await file.read(settings.max_upload_bytes + 1)
    original_filename = file.filename or "uploaded_document"
    try:
        canonical_mime = validate_upload_file(
            filename=original_filename,
            mime_type=file.content_type or "",
            content=content,
            max_size_bytes=settings.max_upload_bytes,
        )
    except DocumentValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    safe_name = sanitize_filename(original_filename)
    stored = storage.save(str(auth.organization_id), str(case.id), safe_name, content)

    doc = Document(
        organization_id=auth.organization_id,
        case_id=case.id,
        uploaded_by_id=auth.user_id,
        original_filename=original_filename[:255],
        safe_filename=safe_name,
        storage_key=stored.storage_key,
        document_type=document_type.strip()[:64] or "supporting_document",
        mime_type=canonical_mime,
        file_size_bytes=stored.size_bytes,
        sha256_hash=stored.sha256_hash,
        upload_status="UPLOADED",
        extraction_status="PENDING",
    )
    db.add(doc)
    db.flush()

    append_audit_event(
        db,
        organization_id=auth.organization_id,
        case_id=case.id,
        actor_id=auth.user_id,
        event_type="DOCUMENT_UPLOADED",
        event_payload={
            "document_id": str(doc.id),
            "safe_filename": doc.safe_filename,
            "document_type": doc.document_type,
            "mime_type": doc.mime_type,
            "file_size_bytes": doc.file_size_bytes,
            "sha256_hash": doc.sha256_hash,
        },
    )
    db.commit()
    db.refresh(doc)
    return DocumentResponse.model_validate(doc)


@router.get("/cases/{case_id}/documents", response_model=list[DocumentResponse])
def list_case_documents(
    case_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[DocumentResponse]:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    docs = db.scalars(
        select(Document)
        .where(Document.case_id == case.id, Document.organization_id == auth.organization_id)
        .order_by(Document.created_at.desc())
    ).all()
    return [DocumentResponse.model_validate(d) for d in docs]


@router.get("/documents/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    doc = db.scalar(
        select(Document).where(Document.id == document_id, Document.organization_id == auth.organization_id)
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return DocumentResponse.model_validate(doc)


@router.post("/documents/{document_id}/extract", response_model=list[EvidenceResponse])
def trigger_document_extraction(
    document_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
    storage: StorageBackend = Depends(get_storage),
) -> list[EvidenceResponse]:
    doc = db.scalar(
        select(Document).where(Document.id == document_id, Document.organization_id == auth.organization_id)
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    try:
        items = extract_document_evidence(db, document=doc, storage=storage, actor_id=auth.user_id)
    except DocumentValidationError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Evidence extraction failed safely: {type(exc).__name__}",
        ) from exc

    return [EvidenceResponse.model_validate(i) for i in items]
