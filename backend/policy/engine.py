"""Policy engine entry point."""

import uuid

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from backend.models.case import Case
from backend.models.decision import PolicyVersion
from backend.models.evidence import Conflict, EvidenceItem, MissingRequirement
from backend.policy.evaluator import PolicyEvaluationResult, evaluate_policy


def get_active_policy_version(
    db: Session,
    *,
    organization_id: uuid.UUID,
    policy_version_id: uuid.UUID | None = None,
) -> PolicyVersion:
    """Fetch a specific published policy version or the organization's default published policy."""
    if policy_version_id is not None:
        policy = db.scalar(
            select(PolicyVersion).where(
                PolicyVersion.id == policy_version_id,
                PolicyVersion.organization_id == organization_id,
            )
        )
        if not policy:
            raise ValueError("Policy version not found for this organization")
        if policy.status != "PUBLISHED":
            raise ValueError("Decisions may only execute against a PUBLISHED immutable policy version")
        return policy

    policy = db.scalar(
        select(PolicyVersion)
        .where(
            PolicyVersion.organization_id == organization_id,
            PolicyVersion.status == "PUBLISHED",
        )
        .order_by(desc(PolicyVersion.is_default), desc(PolicyVersion.version_number))
        .limit(1)
    )
    if not policy:
        raise ValueError("No published policy version exists for this organization")
    return policy


def run_policy_engine(
    *,
    case: Case,
    policy_version: PolicyVersion,
    evidence_items: list[EvidenceItem],
    conflicts: list[Conflict],
    missing_requirements: list[MissingRequirement],
) -> PolicyEvaluationResult:
    if policy_version.status != "PUBLISHED":
        raise ValueError("Policy version must be PUBLISHED before evaluation")
    return evaluate_policy(
        case=case,
        policy_version=policy_version,
        evidence_items=evidence_items,
        conflicts=conflicts,
        missing_requirements=missing_requirements,
    )
