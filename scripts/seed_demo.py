"""Seed (or reset) the TrustChain AI end-to-end synthetic demonstration environment.

All applicant records, documents, and observed outcomes created by this script are
synthetic engineering fixtures for demonstrating the TrustChain AI lifecycle.
"""

import argparse
from decimal import Decimal
import json
from pathlib import Path
import sys

import fitz  # PyMuPDF
from sqlalchemy import delete, select

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.ai.extraction import DeterministicFallbackProvider, extract_document_evidence
from backend.audit.event_store import append_audit_event, verify_organization_audit_chain
from backend.config import get_settings
from backend.database.base import Base
from backend.database.session import SessionLocal, engine
from backend.decisions.orchestrator import execute_decision_pipeline
from backend.feedback.attribution import create_error_attribution
from backend.feedback.outcomes import record_outcome
from backend.models.case import Case, Document
from backend.models.decision import PolicyVersion
from backend.models.organization import Organization, User
from backend.policy.versioning import create_policy_draft, default_loan_policy_rules, publish_policy_version
from backend.security import hash_password
from backend.storage.local import LocalStorageBackend, sanitize_filename

DEMO_ORG_SLUG = "trustchain-demo"
DEMO_EMAIL = "analyst@trustchain.demo"
DEMO_PASSWORD = "TrustChainDemo2026!"
DEMO_CASE_REF = "TC-DEMO-2026-001"


def _build_pdf_bytes(title: str, lines: list[str]) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    y = 72
    page.insert_text((72, y), title, fontsize=15)
    y += 28
    for line in lines:
        page.insert_text((72, y), line, fontsize=11)
        y += 20
    data = doc.tobytes()
    doc.close()
    return data


def _generate_sample_files() -> list[tuple[str, str, bytes]]:
    app_pdf = _build_pdf_bytes(
        "SYNTHETIC LOAN APPLICATION DECLARATION (DEMO FIXTURE)",
        [
            "Applicant Name: Aarav Kulkarni",
            "PAN: ABCDE1234F",
            "Identity Verification Status: VERIFIED",
            "Declared Monthly Income: INR 80,000",
            "Existing Monthly Obligations: INR 12,000",
            "Requested Loan Purpose: Home Renovation",
            "Note: Synthetic engineering test document for TrustChain AI.",
        ],
    )
    bank_pdf = _build_pdf_bytes(
        "SYNTHETIC BANK STATEMENT SUMMARY — Q3 (DEMO FIXTURE)",
        [
            "Account Holder: Aarav Kulkarni",
            "Statement Period End: 2026-11-25",
            "Average Monthly Credit: INR 52,000",
            "Observed 3-Month Credits: INR 50,500 / INR 53,000 / INR 52,500",
            "Note: Synthetic engineering test document for TrustChain AI.",
        ],
    )
    emp_pdf = _build_pdf_bytes(
        "SYNTHETIC EMPLOYMENT & COMPENSATION LETTER (DEMO FIXTURE)",
        [
            "Employee Name: Aarav Kulkarni",
            "Employer Name: Horizon Systems Pvt Ltd",
            "Employment Status: FULL_TIME",
            "Employer Monthly Salary: INR 76,000",
            "Employment Verification Status: INCOMPLETE",
            "HR Verification Note: Direct employer callback pending confirmation.",
        ],
    )

    samples_dir = ROOT_DIR / "examples" / "sample_documents"
    samples_dir.mkdir(parents=True, exist_ok=True)
    files = [
        ("application_declaration.pdf", "application_form", app_pdf),
        ("bank_statement_q3.pdf", "bank_statement", bank_pdf),
        ("employment_letter.pdf", "employment_letter", emp_pdf),
    ]
    for fname, _, content in files:
        (samples_dir / fname).write_bytes(content)

    # Also write sample CSV and JSON fixtures for manual upload testing
    (samples_dir / "sample_obligations.csv").write_text(
        "applicant_name,monthly_existing_obligations,currency\nAarav Kulkarni,12000,INR\n",
        encoding="utf-8",
    )
    (samples_dir / "sample_identity.json").write_text(
        json.dumps(
            {
                "applicant_name": "Aarav Kulkarni",
                "identity_document_number": "ABCDE1234F",
                "identity_verified": True,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    return files


def seed_demo_environment(reset: bool = False) -> dict:
    """Run the full 14-step synthetic demo lifecycle against real backend services."""
    Base.metadata.create_all(bind=engine)
    settings = get_settings()
    storage = LocalStorageBackend(settings.storage_dir)
    sample_files = _generate_sample_files()

    with SessionLocal() as db:
        org = db.scalar(select(Organization).where(Organization.slug == DEMO_ORG_SLUG))
        if not org:
            org = Organization(name="TrustChain Demo Financial", slug=DEMO_ORG_SLUG, is_active=True)
            db.add(org)
            db.flush()

        user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
        if not user:
            user = User(
                organization_id=org.id,
                email=DEMO_EMAIL,
                full_name="Priya Sharma (Demo Risk Analyst)",
                password_hash=hash_password(DEMO_PASSWORD),
                role="admin",
                is_active=True,
            )
            db.add(user)
            db.flush()

        policy = db.scalar(
            select(PolicyVersion).where(
                PolicyVersion.organization_id == org.id,
                PolicyVersion.policy_key == "loan-assessment-standard",
                PolicyVersion.status == "PUBLISHED",
            )
        )
        if not policy:
            draft = create_policy_draft(
                db,
                organization_id=org.id,
                policy_key="loan-assessment-standard",
                name="Standard Loan Assessment Audit Policy",
                description=(
                    "Illustrative decision-auditing workflow policy checking identity completeness, "
                    "income consistency across sources (<=10% variance), employment verification, "
                    "and basic eligibility bounds."
                ),
                rules_json=default_loan_policy_rules(),
                actor_id=user.id,
                is_default=True,
            )
            policy = publish_policy_version(db, policy=draft, actor_id=user.id)

        existing_case = db.scalar(
            select(Case).where(Case.organization_id == org.id, Case.reference_code == DEMO_CASE_REF)
        )
        if existing_case and not reset:
            return {
                "status": "already_seeded",
                "case_id": str(existing_case.id),
                "demo_email": DEMO_EMAIL,
            }

        if existing_case and reset:
            db.execute(delete(Case).where(Case.id == existing_case.id))
            db.commit()

        # 1. Create the synthetic demo case
        demo_case = Case(
            organization_id=org.id,
            created_by_id=user.id,
            reference_code=DEMO_CASE_REF,
            applicant_name="Aarav Kulkarni",
            loan_purpose="Home Renovation (Synthetic Demo)",
            requested_amount=Decimal("500000.00"),
            currency="INR",
            status="OPEN",
            notes=(
                "Synthetic demonstration case: applicant declares INR 80,000/month, bank statement "
                "shows INR 52,000/month average, employment letter shows INR 76,000/month with "
                "incomplete employment verification."
            ),
            is_demo=True,
        )
        db.add(demo_case)
        db.flush()
        append_audit_event(
            db,
            organization_id=org.id,
            case_id=demo_case.id,
            actor_id=user.id,
            event_type="CASE_CREATED",
            event_payload={"case_id": str(demo_case.id), "reference_code": DEMO_CASE_REF, "is_demo": True},
        )
        db.commit()

        # 2-4. Ingest sample documents & extract facts with provenance
        provider = DeterministicFallbackProvider()
        for fname, doc_type, content in sample_files:
            safe_name = sanitize_filename(fname)
            stored = storage.save(str(org.id), str(demo_case.id), safe_name, content)
            doc = Document(
                organization_id=org.id,
                case_id=demo_case.id,
                uploaded_by_id=user.id,
                original_filename=fname,
                safe_filename=safe_name,
                storage_key=stored.storage_key,
                document_type=doc_type,
                mime_type="application/pdf",
                file_size_bytes=stored.size_bytes,
                sha256_hash=stored.sha256_hash,
                upload_status="UPLOADED",
                extraction_status="PENDING",
            )
            db.add(doc)
            db.flush()
            append_audit_event(
                db,
                organization_id=org.id,
                case_id=demo_case.id,
                actor_id=user.id,
                event_type="DOCUMENT_UPLOADED",
                event_payload={"document_id": str(doc.id), "safe_filename": safe_name, "sha256_hash": stored.sha256_hash},
            )
            db.commit()
            extract_document_evidence(db, document=doc, storage=storage, actor_id=user.id, provider=provider)

        # 5-10. Execute deterministic decision pipeline (conflicts, completeness, policy, trace, audit)
        decision = execute_decision_pipeline(
            db,
            organization_id=org.id,
            case_id=demo_case.id,
            policy_version_id=policy.id,
            actor_id=user.id,
        )

        # 11. Verify audit chain
        audit_check = verify_organization_audit_chain(db, org.id)

        # 12-13. Record simulated observed outcome & error attribution
        outcome = record_outcome(
            db,
            organization_id=org.id,
            decision_run_id=decision.id,
            actual_outcome="INCOME_DISCREPANCY_CONFIRMED",
            verification_source="Simulated Post-Review Audit Fixture",
            reviewer_id=user.id,
            notes=(
                "SIMULATED OUTCOME: Manual underwriter callback confirmed bank statement average "
                "(INR 52,000) reflected net take-home after unstated deductions, while declared "
                "income (INR 80,000) included unverified freelance estimates."
            ),
            is_simulated=True,
        )
        create_error_attribution(
            db,
            organization_id=org.id,
            outcome_id=outcome.id,
            category="SOURCE_QUALITY_ERROR",
            description=(
                "Applicant-declared income diverged from verified bank inflows by 35%; "
                "employment verification remained incomplete."
            ),
            actor_id=user.id,
        )

        return {
            "status": "seeded",
            "case_id": str(demo_case.id),
            "decision_id": str(decision.id),
            "decision_state": decision.decision_state,
            "reason_codes": decision.reason_codes,
            "audit_chain_valid": audit_check["valid"],
            "outcome_id": str(outcome.id),
            "demo_email": DEMO_EMAIL,
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed TrustChain AI demo environment")
    parser.add_argument("--reset", action="store_true", help="Reset and recreate the demo case")
    args = parser.parse_args()
    result = seed_demo_environment(reset=args.reset)
    print(json.dumps(result, indent=2))
