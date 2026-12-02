"""Evidence retrieval, manual entry, provenance inspection, and human verification routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.audit.event_store import append_audit_event
from backend.database.base import utcnow
from backend.database.session import get_db
from backend.dependencies import AuthContext, get_current_auth
from backend.evidence.normalization import normalize_extracted_value
from backend.evidence.provenance import create_provenance_record, verify_provenance_integrity
from backend.models.case import Case, Document
from backend.models.evidence import EvidenceItem, ProvenanceRecord
from backend.schemas import (
    EvidenceResponse,
    EvidenceVerifyRequest,
    ManualEvidenceRequest,
    ProvenanceResponse,
)

router = APIRouter(tags=["Evidence"])


@router.get("/cases/{case_id}/evidence", response_model=list[EvidenceResponse])
def list_case_evidence(
    case_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> list[EvidenceResponse]:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    items = db.scalars(
        select(EvidenceItem)
        .where(EvidenceItem.case_id == case.id, EvidenceItem.organization_id == auth.organization_id)
        .order_by(EvidenceItem.created_at.asc())
    ).all()
    return [EvidenceResponse.model_validate(i) for i in items]


@router.post("/cases/{case_id}/evidence/manual", response_model=EvidenceResponse, status_code=status.HTTP_201_CREATED)
def add_manual_evidence(
    case_id: uuid.UUID,
    body: ManualEvidenceRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> EvidenceResponse:
    case = db.scalar(
        select(Case).where(Case.id == case_id, Case.organization_id == auth.organization_id)
    )
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")

    norm = normalize_extracted_value(body.value_raw, body.value_type, body.currency)
    item = EvidenceItem(
        organization_id=auth.organization_id,
        case_id=case.id,
        document_id=None,
        field_name=body.field_name.strip().lower().replace(" ", "_"),
        category=body.category.strip().lower(),
        evidence_class=body.evidence_class,
        value_raw=body.value_raw.strip(),
        value_type=body.value_type,
        value_numeric=norm.numeric_value,
        value_json={"canonical": norm.canonical_value, "unit": norm.currency},
        currency=norm.currency,
        source_page=None,
        supporting_snippet=body.notes or "Manually entered by analyst",
        extraction_confidence=1.0,
        extraction_method="manual_entry",
        ambiguity_status="CLEAR",
        warnings_json=[],
        is_manual=True,
        verification_status="VERIFIED" if body.evidence_class == "VERIFIED_FACT" else "UNVERIFIED",
    )
    db.add(item)
    db.flush()

    create_provenance_record(
        db,
        organization_id=auth.organization_id,
        evidence_item=item,
        document=None,
        extraction_method="manual_entry",
        extractor_version="human-manual-v1",
        transformation_note=f"Manually recorded by {auth.user.email}",
    )
    append_audit_event(
        db,
        organization_id=auth.organization_id,
        case_id=case.id,
        actor_id=auth.user_id,
        event_type="MANUAL_EVIDENCE_ADDED",
        event_payload={
            "evidence_id": str(item.id),
            "field_name": item.field_name,
            "is_manual": True,
        },
    )
    db.commit()
    db.refresh(item)
    return EvidenceResponse.model_validate(item)


@router.get("/evidence/{evidence_id}/provenance", response_model=ProvenanceResponse)
def get_evidence_provenance(
    evidence_id: uuid.UUID,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> ProvenanceResponse:
    rec = db.scalar(
        select(ProvenanceRecord).where(
            ProvenanceRecord.evidence_id == evidence_id,
            ProvenanceRecord.organization_id == auth.organization_id,
        )
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Provenance record not found")

    doc = (
        db.scalar(select(Document).where(Document.id == rec.document_id))
        if rec.document_id
        else None
    )
    integrity = verify_provenance_integrity(rec, doc)
    resp = ProvenanceResponse.model_validate(rec)
    resp.integrity_verification = integrity
    return resp


@router.post("/evidence/{evidence_id}/verify", response_model=EvidenceResponse)
def verify_evidence(
    evidence_id: uuid.UUID,
    body: EvidenceVerifyRequest,
    auth: AuthContext = Depends(get_current_auth),
    db: Session = Depends(get_db),
) -> EvidenceResponse:
    item = db.scalar(
        select(EvidenceItem).where(
            EvidenceItem.id == evidence_id,
            EvidenceItem.organization_id == auth.organization_id,
        )
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence item not found")

    item.verification_status = body.verification_status
    if body.verification_status == "VERIFIED":
        item.evidence_class = "VERIFIED_FACT"
    item.verified_by_id = auth.user_id
    item.verified_at = utcnow()
    item.verification_notes = body.notes

    prov = db.scalar(select(ProvenanceRecord).where(ProvenanceRecord.evidence_id == item.id))
    if prov:
        prov.manual_verification_status = body.verification_status
        prov.transformation_history = [
            *prov.transformation_history,
            {
                "step": "human_verification",
                "status": body.verification_status,
                "actor_id": str(auth.user_id),
                "timestamp": utcnow().isoformat(),
                "notes": body.notes,
            },
        ]

    append_audit_event(
        db,
        organization_id=auth.organization_id,
        case_id=item.case_id,
        actor_id=auth.user_id,
        event_type="EVIDENCE_VERIFIED",
        event_payload={
            "evidence_id": str(item.id),
            "verification_status": body.verification_status,
        },
    )
    db.commit()
    db.refresh(item)
    return EvidenceResponse.model_validate(item)
