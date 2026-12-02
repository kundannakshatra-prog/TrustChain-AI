"""Unit tests for audit hash chain, policy immutability, conflicts, completeness, and calibration."""

from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.audit.event_store import append_audit_event, verify_organization_audit_chain
from backend.evidence.completeness import evaluate_completeness
from backend.evidence.conflict_detection import detect_case_conflicts
from backend.evidence.normalization import normalize_extracted_value
from backend.feedback.calibration import compute_calibration_report
from backend.feedback.outcomes import record_outcome
from backend.models.audit import AuditEvent
from backend.models.case import Case
from backend.models.decision import DecisionRun
from backend.models.evidence import EvidenceItem
from backend.policy.versioning import (
    create_policy_draft,
    default_loan_policy_rules,
    publish_policy_version,
    update_policy_draft,
)


def test_audit_hash_chain_detects_tampering(db_session: Session, seeded_orgs: dict) -> None:
    org_id = seeded_orgs["org_a"].id
    append_audit_event(db_session, organization_id=org_id, event_type="STEP_1", event_payload={"x": 1})
    append_audit_event(db_session, organization_id=org_id, event_type="STEP_2", event_payload={"x": 2})
    db_session.commit()

    valid_res = verify_organization_audit_chain(db_session, org_id)
    assert valid_res["valid"] is True
    assert valid_res["checked_events"] >= 2

    # Tamper with the first event payload in DB
    first_event = db_session.scalar(
        select(AuditEvent).where(AuditEvent.organization_id == org_id).order_by(AuditEvent.sequence_number.asc()).limit(1)
    )
    assert first_event is not None
    first_event.event_payload = {"tampered": True}
    db_session.commit()

    broken_res = verify_organization_audit_chain(db_session, org_id)
    assert broken_res["valid"] is False
    assert broken_res["broken_at_sequence"] == 1


def test_published_policy_is_immutable(db_session: Session, seeded_orgs: dict) -> None:
    org_id = seeded_orgs["org_a"].id
    draft = create_policy_draft(
        db_session,
        organization_id=org_id,
        policy_key="immutability-test",
        name="Draft Policy",
        description=None,
        rules_json=default_loan_policy_rules(),
    )
    published = publish_policy_version(db_session, policy=draft)
    assert published.status == "PUBLISHED"

    with pytest.raises(ValueError, match="immutable"):
        update_policy_draft(db_session, policy=published, rules_json=default_loan_policy_rules())

    with pytest.raises(ValueError, match="already published"):
        publish_policy_version(db_session, policy=published)


def test_decimal_normalization_and_conflict_detection(db_session: Session, seeded_orgs: dict) -> None:
    norm = normalize_extracted_value("₹80,000.50", "currency", "INR")
    assert norm.numeric_value == Decimal("80000.50")
    assert norm.currency == "INR"

    org_id = seeded_orgs["org_a"].id
    case = Case(
        organization_id=org_id,
        reference_code="TC-UNIT-1",
        applicant_name="Test Applicant",
        loan_purpose="Personal",
        requested_amount=Decimal("200000"),
        currency="INR",
    )
    db_session.add(case)
    db_session.flush()

    ev1 = EvidenceItem(
        organization_id=org_id,
        case_id=case.id,
        field_name="declared_monthly_income",
        category="income",
        value_raw="80000",
        value_type="currency",
        value_numeric=Decimal("80000.00"),
        currency="INR",
        is_manual=True,
    )
    ev2 = EvidenceItem(
        organization_id=org_id,
        case_id=case.id,
        field_name="bank_average_monthly_income",
        category="income",
        value_raw="52000",
        value_type="currency",
        value_numeric=Decimal("52000.00"),
        currency="INR",
        is_manual=True,
    )
    ev3 = EvidenceItem(
        organization_id=org_id,
        case_id=case.id,
        field_name="employment_verification_status",
        category="employment",
        value_raw="INCOMPLETE",
        value_type="string",
        is_manual=True,
    )
    db_session.add_all([ev1, ev2, ev3])
    db_session.commit()

    conflicts = detect_case_conflicts(
        db_session, organization_id=org_id, case_id=case.id, evidence_items=[ev1, ev2, ev3]
    )
    assert len(conflicts) == 1
    assert conflicts[0].conflict_type == "NUMERICAL_DISCREPANCY"
    assert conflicts[0].severity == "CRITICAL"

    missing, ratio = evaluate_completeness(
        db_session,
        organization_id=org_id,
        case_id=case.id,
        evidence_items=[ev1, ev2, ev3],
        policy_version=seeded_orgs["policy_a"],
    )
    keys = {m.requirement_key for m in missing}
    assert "employment_verification" in keys
    assert "identity_verification" in keys
    assert 0.0 < ratio < 1.0


def test_calibration_sample_size_safeguards(db_session: Session, seeded_orgs: dict) -> None:
    org_id = seeded_orgs["org_a"].id
    policy = seeded_orgs["policy_a"]

    case = Case(
        organization_id=org_id,
        reference_code="TC-CAL-1",
        applicant_name="Cal Applicant",
        loan_purpose="Personal",
        requested_amount=Decimal("100000"),
        currency="INR",
    )
    db_session.add(case)
    db_session.flush()

    decision = DecisionRun(
        organization_id=org_id,
        case_id=case.id,
        policy_version_id=policy.id,
        decision_state="APPROVAL_ELIGIBLE",
        reason_codes=["ALL_POLICY_CHECKS_SATISFIED"],
        policy_checks_json=[],
        uncertainty_json={"extraction_confidence": {"mean": 0.9}},
        summary="Test",
    )
    db_session.add(decision)
    db_session.commit()

    # 1 sample -> INSUFFICIENT_DATA, metrics withheld
    record_outcome(
        db_session,
        organization_id=org_id,
        decision_run_id=decision.id,
        actual_outcome="APPROVED_AND_PERFORMING",
        verification_source="Test Audit",
        is_simulated=True,
    )
    report_small = compute_calibration_report(db_session, organization_id=org_id)
    assert report_small["calibration_status"] == "INSUFFICIENT_DATA"
    assert report_small["brier_score"] is None
    assert report_small["statistically_supported"] is False

    # Add 10 more -> PRELIMINARY
    for _ in range(10):
        record_outcome(
            db_session,
            organization_id=org_id,
            decision_run_id=decision.id,
            actual_outcome="APPROVED_AND_PERFORMING",
            verification_source="Test Audit",
            is_simulated=True,
        )
    report_prelim = compute_calibration_report(db_session, organization_id=org_id)
    assert report_prelim["calibration_status"] == "PRELIMINARY"
    assert report_prelim["brier_score"] is not None
    assert report_prelim["statistically_supported"] is False
