"""Outcome, ErrorAttribution, and CalibrationRecord models."""

from datetime import datetime
import uuid

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.base import Base, JSONBType, TimestampMixin, UUIDPrimaryKeyMixin, utcnow


class Outcome(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "outcomes"
    __table_args__ = (
        Index("ix_outcomes_org_decision", "organization_id", "decision_run_id"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    decision_run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("decision_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    actual_outcome: Mapped[str] = mapped_column(String(64), nullable=False)
    predicted_outcome: Mapped[str] = mapped_column(String(64), nullable=False)
    discrepancy_detected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    verification_source: Mapped[str] = mapped_column(String(200), nullable=False)
    verification_timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    attributions: Mapped[list["ErrorAttribution"]] = relationship(
        back_populates="outcome",
        cascade="all, delete-orphan",
    )


class ErrorAttribution(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "error_attributions"
    __table_args__ = (
        Index("ix_error_attr_org_cat", "organization_id", "category"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    outcome_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("outcomes.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    related_evidence_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("evidence_items.id", ondelete="SET NULL"),
        nullable=True,
    )
    related_conflict_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("conflicts.id", ondelete="SET NULL"),
        nullable=True,
    )
    attributed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    outcome: Mapped["Outcome"] = relationship(back_populates="attributions")


class CalibrationRecord(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "calibration_records"
    __table_args__ = (
        Index("ix_calibration_org_computed", "organization_id", "computed_at"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    policy_version_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("policy_versions.id", ondelete="SET NULL"),
        nullable=True,
    )
    sample_size: Mapped[int] = mapped_column(Integer, nullable=False)
    minimum_required_samples: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    calibration_status: Mapped[str] = mapped_column(String(32), nullable=False)
    agreement_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    brier_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    expected_calibration_error: Mapped[float | None] = mapped_column(Float, nullable=True)
    metrics_json: Mapped[dict] = mapped_column(JSONBType, default=dict, nullable=False)
    computed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
