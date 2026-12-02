"""Evidence, Provenance, Conflict, and Missing Requirement models."""

from datetime import datetime
from decimal import Decimal
import uuid

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.base import Base, JSONBType, TimestampMixin, UUIDPrimaryKeyMixin, utcnow


class EvidenceItem(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "evidence_items"
    __table_args__ = (
        Index("ix_evidence_org_case", "organization_id", "case_id"),
        Index("ix_evidence_case_field", "case_id", "field_name"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    case_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("documents.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    field_name: Mapped[str] = mapped_column(String(128), nullable=False)
    category: Mapped[str] = mapped_column(String(64), default="general", nullable=False)
    # Distinguishes FACT, EXTRACTED_CLAIM, VERIFIED_FACT, ASSUMPTION, HUMAN_JUDGMENT
    evidence_class: Mapped[str] = mapped_column(String(32), default="EXTRACTED_CLAIM", nullable=False)
    value_raw: Mapped[str] = mapped_column(Text, nullable=False)
    value_type: Mapped[str] = mapped_column(String(32), default="string", nullable=False)
    value_numeric: Mapped[Decimal | None] = mapped_column(Numeric(18, 4), nullable=True)
    value_json: Mapped[dict] = mapped_column(JSONBType, default=dict, nullable=False)
    currency: Mapped[str | None] = mapped_column(String(10), nullable=True)
    source_page: Mapped[int | None] = mapped_column(Integer, nullable=True)
    supporting_snippet: Mapped[str | None] = mapped_column(Text, nullable=True)
    extraction_confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    extraction_method: Mapped[str] = mapped_column(String(64), default="manual", nullable=False)
    ambiguity_status: Mapped[str] = mapped_column(String(32), default="CLEAR", nullable=False)
    warnings_json: Mapped[list] = mapped_column(JSONBType, default=list, nullable=False)
    is_manual: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verification_status: Mapped[str] = mapped_column(String(32), default="UNVERIFIED", nullable=False)
    verified_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    verification_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    observed_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    provenance: Mapped["ProvenanceRecord | None"] = relationship(
        back_populates="evidence_item",
        uselist=False,
        cascade="all, delete-orphan",
    )


class ProvenanceRecord(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "provenance_records"
    __table_args__ = (
        UniqueConstraint("evidence_id", name="uq_provenance_evidence_id"),
        Index("ix_provenance_org_doc", "organization_id", "document_id"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    evidence_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("evidence_items.id", ondelete="CASCADE"),
        nullable=False,
    )
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("documents.id", ondelete="SET NULL"),
        nullable=True,
    )
    original_document_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_page: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_text_reference: Mapped[str | None] = mapped_column(Text, nullable=True)
    extraction_method: Mapped[str] = mapped_column(String(64), nullable=False)
    extractor_version: Mapped[str] = mapped_column(String(64), nullable=False)
    extracted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    manual_verification_status: Mapped[str] = mapped_column(String(32), default="UNVERIFIED", nullable=False)
    transformation_history: Mapped[list] = mapped_column(JSONBType, default=list, nullable=False)
    integrity_hash: Mapped[str] = mapped_column(String(64), nullable=False)

    evidence_item: Mapped["EvidenceItem"] = relationship(back_populates="provenance")


class Conflict(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "conflicts"
    __table_args__ = (
        Index("ix_conflicts_org_case", "organization_id", "case_id"),
        Index("ix_conflicts_case_status", "case_id", "status"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    case_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    conflict_type: Mapped[str] = mapped_column(String(64), nullable=False)
    field_name: Mapped[str] = mapped_column(String(128), nullable=False)
    severity: Mapped[str] = mapped_column(String(32), default="HIGH", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="OPEN", nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    details_json: Mapped[dict] = mapped_column(JSONBType, default=dict, nullable=False)
    tolerance_applied: Mapped[str | None] = mapped_column(String(128), nullable=True)
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolution_rationale: Mapped[str | None] = mapped_column(Text, nullable=True)

    evidence_links: Mapped[list["ConflictEvidence"]] = relationship(
        back_populates="conflict",
        cascade="all, delete-orphan",
    )


class ConflictEvidence(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "conflict_evidence"
    __table_args__ = (
        UniqueConstraint("conflict_id", "evidence_id", name="uq_conflict_evidence_pair"),
    )

    conflict_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("conflicts.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    evidence_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("evidence_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role: Mapped[str] = mapped_column(String(64), default="conflicting_claim", nullable=False)

    conflict: Mapped["Conflict"] = relationship(back_populates="evidence_links")


class MissingRequirement(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "missing_requirements"
    __table_args__ = (
        Index("ix_missing_req_org_case", "organization_id", "case_id"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    case_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    policy_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("policy_versions.id", ondelete="SET NULL"),
        nullable=True,
    )
    requirement_key: Mapped[str] = mapped_column(String(128), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    reason_code: Mapped[str] = mapped_column(String(64), nullable=False)
    severity: Mapped[str] = mapped_column(String(32), default="HIGH", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="MISSING", nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
