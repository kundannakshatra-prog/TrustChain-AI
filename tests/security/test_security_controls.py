"""Security control tests: tenant isolation, upload validation, path traversal, CSRF, log redaction."""

import logging

from fastapi.testclient import TestClient
import pytest

from backend.security import RedactingLogFilter, hash_password, verify_password
from backend.storage.local import LocalStorageBackend, sanitize_filename
from tests.conftest import auth_headers


def test_cross_tenant_organization_isolation(client: TestClient, seeded_orgs: dict) -> None:
    headers_a = auth_headers(client, "alice@alpha.org", "AlphaPass123!")
    headers_b = auth_headers(client, "bob@beta.org", "BetaPass123!")

    created = client.post(
        "/api/v1/cases",
        headers=headers_a,
        json={
            "reference_code": "TC-SECRET-A",
            "applicant_name": "Confidential Applicant",
            "loan_purpose": "Business",
            "requested_amount": 300000,
            "currency": "INR",
        },
    )
    assert created.status_code == 201
    case_a_id = created.json()["id"]

    # Org B must NOT see Org A's case in list or direct get/patch
    list_b = client.get("/api/v1/cases", headers=headers_b).json()
    assert all(c["id"] != case_a_id for c in list_b["items"])

    assert client.get(f"/api/v1/cases/{case_a_id}", headers=headers_b).status_code == 404
    assert (
        client.patch(f"/api/v1/cases/{case_a_id}", headers=headers_b, json={"status": "CLOSED"}).status_code
        == 404
    )
    assert client.get(f"/api/v1/cases/{case_a_id}/evidence", headers=headers_b).status_code == 404


def test_upload_signature_and_extension_validation(client: TestClient, seeded_orgs: dict) -> None:
    headers = auth_headers(client, "alice@alpha.org", "AlphaPass123!")
    case_id = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "reference_code": "TC-SEC-UP",
            "applicant_name": "Upload Tester",
            "loan_purpose": "Personal",
            "requested_amount": 100000,
            "currency": "INR",
        },
    ).json()["id"]

    # Spoofed PDF (wrong magic bytes)
    bad_pdf = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("spoof.pdf", b"NOT_A_REAL_PDF_FILE", "application/pdf")},
        data={"document_type": "bank_statement"},
    )
    assert bad_pdf.status_code == 400

    # Disallowed executable extension
    bad_ext = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
        data={"document_type": "supporting_document"},
    )
    assert bad_ext.status_code == 400


def test_path_traversal_protection(tmp_path) -> None:
    assert sanitize_filename("../../etc/passwd.pdf") == "passwd.pdf"
    storage = LocalStorageBackend(tmp_path)
    with pytest.raises(ValueError, match="Invalid storage key|Path traversal"):
        storage.read("../../etc/passwd")


def test_csrf_required_for_cookie_authenticated_mutations(client: TestClient, seeded_orgs: dict) -> None:
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@alpha.org", "password": "AlphaPass123!"},
    )
    assert login_resp.status_code == 200
    assert "tc_access_token" in login_resp.cookies
    assert "tc_csrf_token" in login_resp.cookies

    # POST using cookie auth without X-CSRF-Token header must be rejected with 403
    no_csrf = client.post(
        "/api/v1/cases",
        json={
            "reference_code": "TC-CSRF-1",
            "applicant_name": "CSRF Test",
            "loan_purpose": "Personal",
            "requested_amount": 50000,
            "currency": "INR",
        },
    )
    assert no_csrf.status_code == 403

    # With matching X-CSRF-Token header it succeeds
    with_csrf = client.post(
        "/api/v1/cases",
        headers={"X-CSRF-Token": login_resp.cookies["tc_csrf_token"]},
        json={
            "reference_code": "TC-CSRF-2",
            "applicant_name": "CSRF Valid",
            "loan_purpose": "Personal",
            "requested_amount": 50000,
            "currency": "INR",
        },
    )
    assert with_csrf.status_code == 201


def test_password_hashing_and_log_redaction() -> None:
    hashed = hash_password("SuperSecretPass!99")
    assert hashed.startswith("$argon2")
    assert "SuperSecretPass!99" not in hashed
    assert verify_password("SuperSecretPass!99", hashed) is True
    assert verify_password("WrongPass", hashed) is False

    filt = RedactingLogFilter()
    rec = logging.LogRecord(
        name="test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="Failed with GEMINI_API_KEY=AIzaSySecretValue123 and Bearer eyJhbGciOiJIUzI1NiJ9.abc.def",
        args=(),
        exc_info=None,
    )
    filt.filter(rec)
    assert "AIzaSySecretValue123" not in rec.msg
    assert "eyJhbGciOiJIUzI1NiJ9" not in rec.msg
    assert "[REDACTED]" in rec.msg
