"""Provenance tracking and SHA-256 content-consistency verification."""

from typing import Any
import uuid

from sqlalchemy.orm import Session

from backend.audit.integrity import canonical_hash
from backend.database.base import utcnow
from backend.models.case import Document
from backend.models.evidence import EvidenceItem, ProvenanceRecord


def compute_provenance_hash(
    *,
    evidence_id: uuid.UUID,
    document_id: uuid.UUID | None,
    original_document_hash: str | None,
    source_page: int | None,
    source_text_reference: str | None,
    extraction_method: str,
    extractor_version: str,
) -> str:
    """Compute a SHA-256 digest of the provenance record fields."""
    return canonical_hash(
        {
            "evidence_id": str(evidence_id),
            "document_id": str(document_id) if document_id else None,
            "original_document_hash": original_document_hash,
            "source_page": source_page,
            "source_text_reference": source_text_reference,
            "extraction_method": extraction_method,
            "extractor_version": extractor_version,
        }
    )


def create_provenance_record(
    db: Session,
    *,
    organization_id: uuid.UUID,
    evidence_item: EvidenceItem,
    document: Document | None,
    extraction_method: str,
    extractor_version: str,
    transformation_note: str,
) -> ProvenanceRecord:
    """Create and persist a ProvenanceRecord linked to an EvidenceItem."""
    doc_hash = document.sha256_hash if document else None
    doc_id = document.id if document else None
    now = utcnow()
    integrity_hash = compute_provenance_hash(
        evidence_id=evidence_item.id,
        document_id=doc_id,
        original_document_hash=doc_hash,
        source_page=evidence_item.source_page,
        source_text_reference=evidence_item.supporting_snippet,
        extraction_method=extraction_method,
        extractor_version=extractor_version,
    )
    record = ProvenanceRecord(
        organization_id=organization_id,
        evidence_id=evidence_item.id,
        document_id=doc_id,
        original_document_hash=doc_hash,
        source_page=evidence_item.source_page,
        source_text_reference=evidence_item.supporting_snippet,
        extraction_method=extraction_method,
        extractor_version=extractor_version,
        extracted_at=now,
        manual_verification_status=evidence_item.verification_status,
        transformation_history=[
            {
                "step": "initial_extraction" if not evidence_item.is_manual else "manual_entry",
                "timestamp": now.isoformat(),
                "note": transformation_note,
            }
        ],
        integrity_hash=integrity_hash,
    )
    db.add(record)
    db.flush()
    return record


def verify_provenance_integrity(record: ProvenanceRecord, document: Document | None) -> dict[str, Any]:
    """Verify internal provenance digest and document SHA-256 consistency."""
    expected_hash = compute_provenance_hash(
        evidence_id=record.evidence_id,
        document_id=record.document_id,
        original_document_hash=record.original_document_hash,
        source_page=record.source_page,
        source_text_reference=record.source_text_reference,
        extraction_method=record.extraction_method,
        extractor_version=record.extractor_version,
    )
    provenance_hash_matches = expected_hash == record.integrity_hash
    document_hash_matches = (
        True if document is None else (document.sha256_hash == record.original_document_hash)
    )
    return {
        "provenance_hash_valid": provenance_hash_matches,
        "document_hash_consistent": document_hash_matches,
        "valid": provenance_hash_matches and document_hash_matches,
        "disclosure": (
            "SHA-256 verification confirms byte-level consistency with the previously recorded digest; "
            "it does not prove external document authenticity."
        ),
    }
