"""Deterministic policy rule evaluator."""

from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any

from backend.models.case import Case
from backend.models.decision import PolicyVersion
from backend.models.evidence import Conflict, EvidenceItem, MissingRequirement


@dataclass
class PolicyEvaluationResult:
    decision_state: str
    reason_codes: list[str] = field(default_factory=list)
    checks: list[dict[str, Any]] = field(default_factory=list)
    summary: str = ""


def evaluate_policy(
    *,
    case: Case,
    policy_version: PolicyVersion,
    evidence_items: list[EvidenceItem],
    conflicts: list[Conflict],
    missing_requirements: list[MissingRequirement],
) -> PolicyEvaluationResult:
    """Deterministically evaluate a case against an immutable published PolicyVersion."""
    rules = policy_version.rules_json
    thresholds = rules.get("thresholds", {})
    min_income = Decimal(str(thresholds.get("min_monthly_income", 30000)))
    max_dti = Decimal(str(thresholds.get("max_debt_to_income_ratio", 0.50)))
    max_lti = Decimal(str(thresholds.get("max_loan_to_annual_income_ratio", 4.0)))
    missing_emp_action = str(thresholds.get("missing_employment_action", "REVIEW_REQUIRED"))

    checks: list[dict[str, Any]] = []
    reason_codes: list[str] = []
    review_triggers: list[str] = []
    insufficient_triggers: list[str] = []
    ineligible_triggers: list[str] = []

    open_conflicts = [c for c in conflicts if c.status in {"OPEN", "UNDER_REVIEW"}]
    missing_by_key = {m.requirement_key: m for m in missing_requirements}

    # Check 1: Mandatory identity verification
    identity_items = [i for i in evidence_items if i.category == "identity"]
    if "identity_verification" in missing_by_key:
        reason = missing_by_key["identity_verification"].reason_code
        review_triggers.append(reason)
        reason_codes.append(reason)
        checks.append(
            {
                "check_id": "identity_verification_present",
                "label": "Mandatory Identity Evidence",
                "status": "REVIEW_TRIGGERED",
                "reason_code": reason,
                "evidence_ids": [str(i.id) for i in identity_items],
                "details": "Mandatory identity verification evidence is missing.",
            }
        )
    else:
        checks.append(
            {
                "check_id": "identity_verification_present",
                "label": "Mandatory Identity Evidence",
                "status": "PASSED",
                "reason_code": None,
                "evidence_ids": [str(i.id) for i in identity_items],
                "details": "Identity evidence is present.",
            }
        )

    # Check 2: Open material conflicts (income, identity, employment)
    income_conflicts = [c for c in open_conflicts if "income" in c.field_name]
    if income_conflicts:
        reason = "MATERIAL_INCOME_CONFLICT"
        review_triggers.append(reason)
        reason_codes.append(reason)
        ev_ids = sorted({str(link.evidence_id) for c in income_conflicts for link in c.evidence_links})
        checks.append(
            {
                "check_id": "no_material_income_conflict",
                "label": "Income Consistency Across Sources",
                "status": "REVIEW_TRIGGERED",
                "reason_code": reason,
                "evidence_ids": ev_ids,
                "details": income_conflicts[0].description,
            }
        )
    else:
        income_ev = [i for i in evidence_items if i.category == "income"]
        checks.append(
            {
                "check_id": "no_material_income_conflict",
                "label": "Income Consistency Across Sources",
                "status": "PASSED",
                "reason_code": None,
                "evidence_ids": [str(i.id) for i in income_ev],
                "details": "No unresolved material income discrepancies detected.",
            }
        )

    other_high_conflicts = [
        c for c in open_conflicts if "income" not in c.field_name and c.severity in {"HIGH", "CRITICAL"}
    ]
    if other_high_conflicts:
        reason = "UNRESOLVED_EVIDENCE_CONFLICT"
        review_triggers.append(reason)
        reason_codes.append(reason)
        ev_ids = sorted({str(link.evidence_id) for c in other_high_conflicts for link in c.evidence_links})
        checks.append(
            {
                "check_id": "no_high_severity_conflicts",
                "label": "Cross-Document Consistency",
                "status": "REVIEW_TRIGGERED",
                "reason_code": reason,
                "evidence_ids": ev_ids,
                "details": f"{len(other_high_conflicts)} high-severity conflict(s) remain open.",
            }
        )

    # Check 3: Employment verification completeness
    emp_items = [i for i in evidence_items if i.category == "employment"]
    if "employment_verification" in missing_by_key:
        m = missing_by_key["employment_verification"]
        reason_codes.append(m.reason_code)
        if missing_emp_action == "INSUFFICIENT_EVIDENCE":
            insufficient_triggers.append(m.reason_code)
        else:
            review_triggers.append(m.reason_code)
        checks.append(
            {
                "check_id": "employment_verification_complete",
                "label": "Employment Verification Completeness",
                "status": "REVIEW_TRIGGERED",
                "reason_code": m.reason_code,
                "evidence_ids": [str(i.id) for i in emp_items],
                "details": m.description,
            }
        )
    else:
        checks.append(
            {
                "check_id": "employment_verification_complete",
                "label": "Employment Verification Completeness",
                "status": "PASSED",
                "reason_code": None,
                "evidence_ids": [str(i.id) for i in emp_items],
                "details": "Employment verification is complete.",
            }
        )

    # Check 4: Other missing required evidence
    other_missing = [
        m for k, m in missing_by_key.items() if k not in {"identity_verification", "employment_verification"}
    ]
    if other_missing:
        for m in other_missing:
            reason_codes.append(m.reason_code)
            if m.severity in {"CRITICAL", "HIGH"}:
                insufficient_triggers.append(m.reason_code)
            else:
                review_triggers.append(m.reason_code)
        checks.append(
            {
                "check_id": "supporting_evidence_completeness",
                "label": "Supporting Evidence Completeness",
                "status": "FAILED",
                "reason_code": other_missing[0].reason_code,
                "evidence_ids": [],
                "details": "; ".join(m.description for m in other_missing),
            }
        )
    else:
        checks.append(
            {
                "check_id": "supporting_evidence_completeness",
                "label": "Supporting Evidence Completeness",
                "status": "PASSED",
                "reason_code": None,
                "evidence_ids": [],
                "details": "All supporting document categories are represented.",
            }
        )

    # Check 5: Conservative financial eligibility constraints (only evaluated using lowest observed income when available)
    income_numeric_items = [
        i
        for i in evidence_items
        if i.field_name in {"declared_monthly_income", "bank_average_monthly_income", "employer_monthly_income"}
        and i.value_numeric is not None
    ]
    obligation_items = [
        i for i in evidence_items if i.field_name == "monthly_existing_obligations" and i.value_numeric is not None
    ]

    if income_numeric_items:
        # Use conservative minimum income for threshold check without resolving conflicts
        conservative_income = min(i.value_numeric for i in income_numeric_items if i.value_numeric is not None)
        if conservative_income < min_income:
            reason = "BELOW_MIN_MONTHLY_INCOME"
            ineligible_triggers.append(reason)
            reason_codes.append(reason)
            checks.append(
                {
                    "check_id": "minimum_monthly_income",
                    "label": "Minimum Monthly Income Threshold",
                    "status": "FAILED",
                    "reason_code": reason,
                    "evidence_ids": [str(i.id) for i in income_numeric_items],
                    "details": f"Lowest observed monthly income ({conservative_income}) is below configured minimum ({min_income}).",
                }
            )
        else:
            checks.append(
                {
                    "check_id": "minimum_monthly_income",
                    "label": "Minimum Monthly Income Threshold",
                    "status": "PASSED",
                    "reason_code": None,
                    "evidence_ids": [str(i.id) for i in income_numeric_items],
                    "details": f"Observed income meets configured threshold (>= {min_income}).",
                }
            )

        if obligation_items and conservative_income > Decimal("0"):
            obligations = max(i.value_numeric for i in obligation_items if i.value_numeric is not None)
            dti = (obligations / conservative_income).quantize(Decimal("0.0001"))
            if dti > max_dti:
                reason = "DTI_EXCEEDS_POLICY_LIMIT"
                ineligible_triggers.append(reason)
                reason_codes.append(reason)
                checks.append(
                    {
                        "check_id": "debt_to_income_ratio",
                        "label": "Debt-to-Income Ratio",
                        "status": "FAILED",
                        "reason_code": reason,
                        "evidence_ids": [str(i.id) for i in obligation_items + income_numeric_items],
                        "details": f"Computed DTI ({dti}) exceeds configured limit ({max_dti}).",
                    }
                )
            else:
                checks.append(
                    {
                        "check_id": "debt_to_income_ratio",
                        "label": "Debt-to-Income Ratio",
                        "status": "PASSED",
                        "reason_code": None,
                        "evidence_ids": [str(i.id) for i in obligation_items + income_numeric_items],
                        "details": f"Computed DTI ({dti}) is within configured limit (<= {max_dti}).",
                    }
                )

        annual_income = conservative_income * Decimal("12")
        if annual_income > Decimal("0"):
            lti = (case.requested_amount / annual_income).quantize(Decimal("0.01"))
            if lti > max_lti:
                reason = "LOAN_TO_INCOME_EXCEEDS_LIMIT"
                ineligible_triggers.append(reason)
                reason_codes.append(reason)
                checks.append(
                    {
                        "check_id": "loan_to_annual_income",
                        "label": "Loan-to-Annual-Income Limit",
                        "status": "FAILED",
                        "reason_code": reason,
                        "evidence_ids": [str(i.id) for i in income_numeric_items],
                        "details": f"Requested loan ratio ({lti}x annual income) exceeds limit ({max_lti}x).",
                    }
                )
            else:
                checks.append(
                    {
                        "check_id": "loan_to_annual_income",
                        "label": "Loan-to-Annual-Income Limit",
                        "status": "PASSED",
                        "reason_code": None,
                        "evidence_ids": [str(i.id) for i in income_numeric_items],
                        "details": f"Requested loan ratio ({lti}x annual income) is within limit (<= {max_lti}x).",
                    }
                )

    # Determine final deterministic decision state
    # Priority: Review triggers (conflicts/identity/employment) > Insufficient Evidence > Ineligible > Approval Eligible
    if review_triggers:
        decision_state = "REVIEW_REQUIRED"
        summary = (
            f"Human review required under policy {policy_version.policy_key} v{policy_version.version_number} "
            f"due to: {', '.join(dict.fromkeys(reason_codes))}."
        )
    elif insufficient_triggers:
        decision_state = "INSUFFICIENT_EVIDENCE"
        summary = (
            f"Insufficient evidence under policy {policy_version.policy_key} v{policy_version.version_number}: "
            f"{', '.join(dict.fromkeys(reason_codes))}."
        )
    elif ineligible_triggers:
        decision_state = "INELIGIBLE"
        summary = (
            f"Application does not satisfy configured eligibility constraints under "
            f"{policy_version.policy_key} v{policy_version.version_number}: {', '.join(dict.fromkeys(reason_codes))}."
        )
    else:
        decision_state = "APPROVAL_ELIGIBLE"
        reason_codes = ["ALL_POLICY_CHECKS_SATISFIED"]
        summary = (
            f"All configured policy checks satisfied under {policy_version.policy_key} "
            f"v{policy_version.version_number}. Ready for human approval."
        )

    return PolicyEvaluationResult(
        decision_state=decision_state,
        reason_codes=list(dict.fromkeys(reason_codes)),
        checks=checks,
        summary=summary,
    )
