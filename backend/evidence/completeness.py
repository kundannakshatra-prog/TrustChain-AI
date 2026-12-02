"""Policy-driven missing-information and completeness analysis."""

from typing import Any
import uuid

from sqlalchemy import delete
from sqlalchemy.orm import Session

from backend.models.decision import PolicyVersion
from backend.models.evidence import EvidenceItem, MissingRequirement

DEFAULT_REQUIRED_EVIDENCE: list[dict[str, Any]] = [
    {
        "requirement_key": "identity_verification",
        "category": "identity",
        "accepted_fields": ["identity_verified", "identity_document_number", "applicant_name"],
        "severity": "CRITICAL",
        "reason_code": "MISSING_IDENTITY_EVIDENCE",
        "description": "Verified applicant identity evidence is required.",
    },
    {
        "requirement_key": "income_verification",
        "category": "income",
        "accepted_fields": ["declared_monthly_income", "bank_average_monthly_income", "employer_monthly_income"],
        "severity": "HIGH",
        "reason_code": "MISSING_INCOME_EVIDENCE",
        "description": "At least one supporting monthly income record is required.",
    },
    {
        "requirement_key": "employment_verification",
        "category": "employment",
        "accepted_fields": ["employment_verification_status"],
        "required_positive_values": ["VERIFIED", "COMPLETE", "CONFIRMED"],
        "severity": "HIGH",
        "reason_code": "INCOMPLETE_EMPLOYMENT_VERIFICATION",
        "description": "Completed employment verification confirmation is required.",
    },
    {
        "requirement_key": "bank_statement",
        "category": "bank_statement",
        "accepted_fields": ["bank_average_monthly_income", "statement_period_end", "bank_account_holder"],
        "severity": "HIGH",
        "reason_code": "MISSING_BANK_STATEMENT",
        "description": "Recent bank statement evidence is required.",
    },
    {
        "requirement_key": "existing_obligations",
        "category": "obligations",
        "accepted_fields": ["monthly_existing_obligations"],
        "severity": "MEDIUM",
        "reason_code": "MISSING_OBLIGATIONS_DISCLOSURE",
        "description": "Existing monthly financial obligations disclosure is required.",
    },
]


def evaluate_completeness(
    db: Session,
    *,
    organization_id: uuid.UUID,
    case_id: uuid.UUID,
    evidence_items: list[EvidenceItem],
    policy_version: PolicyVersion | None = None,
) -> tuple[list[MissingRequirement], float]:
    """Evaluate required evidence against configured policy and persist missing requirements.

    Returns (missing_requirements, completeness_ratio).
    """
    requirements = (
        policy_version.rules_json.get("required_evidence", DEFAULT_REQUIRED_EVIDENCE)
        if policy_version and isinstance(policy_version.rules_json, dict)
        else DEFAULT_REQUIRED_EVIDENCE
    )

    # Clear previous computed missing requirements for this case before recomputing deterministically
    db.execute(delete(MissingRequirement).where(MissingRequirement.case_id == case_id))
    db.flush()

    by_field: dict[str, list[EvidenceItem]] = {}
    for item in evidence_items:
        by_field.setdefault(item.field_name, []).append(item)

    missing_records: list[MissingRequirement] = []
    satisfied_count = 0

    for req in requirements:
        accepted_fields = req.get("accepted_fields", [])
        matching_items: list[EvidenceItem] = []
        for f in accepted_fields:
            matching_items.extend(by_field.get(f, []))

        positive_values = req.get("required_positive_values")
        if not matching_items:
            status_val = "MISSING"
            desc = req.get("description", f"Missing required evidence: {req['requirement_key']}")
            rec = MissingRequirement(
                organization_id=organization_id,
                case_id=case_id,
                policy_version_id=policy_version.id if policy_version else None,
                requirement_key=req["requirement_key"],
                category=req.get("category", "general"),
                reason_code=req.get("reason_code", "MISSING_REQUIRED_EVIDENCE"),
                severity=req.get("severity", "HIGH"),
                status=status_val,
                description=desc,
            )
            db.add(rec)
            missing_records.append(rec)
            continue

        if positive_values:
            allowed_upper = {str(v).upper() for v in positive_values}
            has_verified = any(str(i.value_raw).strip().upper() in allowed_upper for i in matching_items)
            if not has_verified:
                observed = ", ".join(sorted({str(i.value_raw) for i in matching_items}))
                rec = MissingRequirement(
                    organization_id=organization_id,
                    case_id=case_id,
                    policy_version_id=policy_version.id if policy_version else None,
                    requirement_key=req["requirement_key"],
                    category=req.get("category", "general"),
                    reason_code=req.get("reason_code", "INCOMPLETE_VERIFICATION"),
                    severity=req.get("severity", "HIGH"),
                    status="INCOMPLETE",
                    description=f"{req.get('description', req['requirement_key'])} Observed status: {observed}.",
                )
                db.add(rec)
                missing_records.append(rec)
                continue

        satisfied_count += 1

    db.flush()
    total = len(requirements)
    ratio = round(satisfied_count / total, 4) if total > 0 else 1.0
    return missing_records, ratio
