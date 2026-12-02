"""Policy schema validation, default policy definition, and immutable versioning."""

from typing import Any, Literal
import uuid

from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from backend.audit.event_store import append_audit_event
from backend.audit.integrity import canonical_hash
from backend.database.base import utcnow
from backend.evidence.completeness import DEFAULT_REQUIRED_EVIDENCE
from backend.models.decision import PolicyVersion


class RequiredEvidenceRule(BaseModel):
    requirement_key: str
    category: str
    accepted_fields: list[str]
    required_positive_values: list[str] | None = None
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] = "HIGH"
    reason_code: str
    description: str


class PolicyThresholds(BaseModel):
    min_monthly_income: float = Field(default=30000.0, ge=0)
    max_debt_to_income_ratio: float = Field(default=0.50, gt=0, le=1.0)
    max_loan_to_annual_income_ratio: float = Field(default=4.0, gt=0)
    monthly_income_conflict_tolerance_pct: float = Field(default=10.0, ge=0, le=100)
    stale_evidence_days: int = Field(default=90, ge=1)
    missing_employment_action: Literal["REVIEW_REQUIRED", "INSUFFICIENT_EVIDENCE"] = "REVIEW_REQUIRED"


class PolicyRulesSchema(BaseModel):
    schema_version: str = "1.0"
    domain: str = "loan_application_assessment"
    disclaimer: str = (
        "Illustrative engineering workflow policy for decision auditing; not production credit scoring "
        "or regulatory compliance advice."
    )
    thresholds: PolicyThresholds = Field(default_factory=PolicyThresholds)
    required_evidence: list[RequiredEvidenceRule] = Field(
        default_factory=lambda: [RequiredEvidenceRule(**r) for r in DEFAULT_REQUIRED_EVIDENCE]
    )


def default_loan_policy_rules() -> dict[str, Any]:
    return PolicyRulesSchema().model_dump()


def validate_policy_rules(rules: dict[str, Any]) -> dict[str, Any]:
    """Validate policy configuration against strict Pydantic schema."""
    validated = PolicyRulesSchema.model_validate(rules)
    return validated.model_dump()


def create_policy_draft(
    db: Session,
    *,
    organization_id: uuid.UUID,
    policy_key: str,
    name: str,
    description: str | None,
    rules_json: dict[str, Any],
    actor_id: uuid.UUID | None = None,
    is_default: bool = False,
) -> PolicyVersion:
    """Create a new DRAFT policy version with auto-incremented version_number."""
    validated_rules = validate_policy_rules(rules_json)
    latest = db.scalar(
        select(PolicyVersion)
        .where(
            PolicyVersion.organization_id == organization_id,
            PolicyVersion.policy_key == policy_key,
        )
        .order_by(desc(PolicyVersion.version_number))
        .limit(1)
    )
    next_version = (latest.version_number + 1) if latest else 1
    content_hash = canonical_hash(validated_rules)

    policy = PolicyVersion(
        organization_id=organization_id,
        policy_key=policy_key,
        name=name,
        description=description,
        version_number=next_version,
        status="DRAFT",
        schema_version=validated_rules.get("schema_version", "1.0"),
        rules_json=validated_rules,
        content_hash=content_hash,
        created_by_id=actor_id,
        is_default=is_default,
    )
    db.add(policy)
    db.flush()

    append_audit_event(
        db,
        organization_id=organization_id,
        actor_id=actor_id,
        event_type="POLICY_DRAFT_CREATED",
        event_payload={
            "policy_id": str(policy.id),
            "policy_key": policy.policy_key,
            "version_number": policy.version_number,
            "content_hash": content_hash,
        },
    )
    db.commit()
    return policy


def publish_policy_version(
    db: Session,
    *,
    policy: PolicyVersion,
    actor_id: uuid.UUID | None = None,
) -> PolicyVersion:
    """Publish a DRAFT policy version, rendering it immutable."""
    if policy.status == "PUBLISHED":
        raise ValueError("Policy version is already published and immutable")
    if policy.status != "DRAFT":
        raise ValueError(f"Cannot publish policy in status {policy.status}")

    policy.status = "PUBLISHED"
    policy.published_at = utcnow()
    policy.published_by_id = actor_id
    policy.content_hash = canonical_hash(policy.rules_json)
    db.flush()

    append_audit_event(
        db,
        organization_id=policy.organization_id,
        actor_id=actor_id,
        event_type="POLICY_VERSION_PUBLISHED",
        event_payload={
            "policy_id": str(policy.id),
            "policy_key": policy.policy_key,
            "version_number": policy.version_number,
            "content_hash": policy.content_hash,
        },
    )
    db.commit()
    return policy


def update_policy_draft(
    db: Session,
    *,
    policy: PolicyVersion,
    rules_json: dict[str, Any],
) -> PolicyVersion:
    """Update a DRAFT policy; strictly reject edits to PUBLISHED versions."""
    if policy.status != "DRAFT":
        raise ValueError("Published policy versions are immutable and cannot be modified")
    validated = validate_policy_rules(rules_json)
    policy.rules_json = validated
    policy.content_hash = canonical_hash(validated)
    db.commit()
    return policy
