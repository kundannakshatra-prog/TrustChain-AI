"""End-to-end API contract and lifecycle tests."""

import json

from fastapi.testclient import TestClient

from tests.conftest import auth_headers, make_pdf_bytes


def test_health_and_ready(client: TestClient) -> None:
    h = client.get("/api/v1/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    r = client.get("/api/v1/ready")
    assert r.status_code == 200
    assert r.json()["database"] == "connected"


def test_full_end_to_end_loan_audit_lifecycle(client: TestClient, seeded_orgs: dict) -> None:
    headers = auth_headers(client, "alice@alpha.org", "AlphaPass123!")

    # 1. Auth /me
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "alice@alpha.org"

    # 2. Create case
    c_resp = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "reference_code": "TC-API-001",
            "applicant_name": "Aarav Kulkarni",
            "loan_purpose": "Home Renovation",
            "requested_amount": 500000,
            "currency": "INR",
        },
    )
    assert c_resp.status_code == 201, c_resp.text
    case_id = c_resp.json()["id"]

    # 3. Upload PDF, CSV, and JSON documents
    app_pdf = make_pdf_bytes(
        [
            "Applicant Name: Aarav Kulkarni",
            "Identity Verification Status: VERIFIED",
            "Declared Monthly Income: INR 80,000",
        ]
    )
    bank_pdf = make_pdf_bytes(
        [
            "Account Holder: Aarav Kulkarni",
            "Statement Period End: 2026-11-25",
            "Average Monthly Credit: INR 52,000",
        ]
    )
    emp_pdf = make_pdf_bytes(
        [
            "Employee Name: Aarav Kulkarni",
            "Employer Monthly Salary: INR 76,000",
            "Employment Verification Status: INCOMPLETE",
        ]
    )
    csv_bytes = b"applicant_name,monthly_existing_obligations\nAarav Kulkarni,12000\n"
    json_bytes = json.dumps({"identity_document_number": "ABCDE1234F"}).encode("utf-8")

    uploaded_ids = []
    for fname, content, mime, dtype in [
        ("app.pdf", app_pdf, "application/pdf", "application_form"),
        ("bank.pdf", bank_pdf, "application/pdf", "bank_statement"),
        ("emp.pdf", emp_pdf, "application/pdf", "employment_letter"),
        ("obligations.csv", csv_bytes, "text/csv", "supporting_document"),
        ("id.json", json_bytes, "application/json", "identity_document"),
    ]:
        up = client.post(
            f"/api/v1/cases/{case_id}/documents",
            headers=headers,
            files={"file": (fname, content, mime)},
            data={"document_type": dtype},
        )
        assert up.status_code == 201, f"{fname}: {up.text}"
        uploaded_ids.append(up.json()["id"])

    # 4. Extract facts from every uploaded document
    for doc_id in uploaded_ids:
        ex = client.post(f"/api/v1/documents/{doc_id}/extract", headers=headers)
        assert ex.status_code == 200, ex.text
        assert len(ex.json()) >= 1

    # 5. List evidence, inspect provenance, verify one fact, add manual evidence
    ev_list = client.get(f"/api/v1/cases/{case_id}/evidence", headers=headers).json()
    assert len(ev_list) >= 8
    first_ev_id = ev_list[0]["id"]

    prov = client.get(f"/api/v1/evidence/{first_ev_id}/provenance", headers=headers)
    assert prov.status_code == 200
    assert prov.json()["integrity_verification"]["valid"] is True

    ver = client.post(
        f"/api/v1/evidence/{first_ev_id}/verify",
        headers=headers,
        json={"verification_status": "VERIFIED", "notes": "Checked source"},
    )
    assert ver.status_code == 200
    assert ver.json()["evidence_class"] == "VERIFIED_FACT"

    man = client.post(
        f"/api/v1/cases/{case_id}/evidence/manual",
        headers=headers,
        json={
            "field_name": "underwriter_note",
            "category": "general",
            "value_raw": "Follow-up requested",
            "value_type": "string",
            "evidence_class": "HUMAN_JUDGMENT",
        },
    )
    assert man.status_code == 201
    assert man.json()["is_manual"] is True

    # 6. Run analysis -> conflicts, missing requirements, evidence graph
    an = client.post(f"/api/v1/cases/{case_id}/analyze", headers=headers)
    assert an.status_code == 200

    conflicts = client.get(f"/api/v1/cases/{case_id}/conflicts", headers=headers).json()
    assert any(c["conflict_type"] == "NUMERICAL_DISCREPANCY" and c["field_name"] == "monthly_income" for c in conflicts)

    missing = client.get(f"/api/v1/cases/{case_id}/missing-requirements", headers=headers).json()
    assert any(m["requirement_key"] == "employment_verification" for m in missing)

    # 7. Execute deterministic decision
    dec_resp = client.post(f"/api/v1/cases/{case_id}/decisions", headers=headers, json={})
    assert dec_resp.status_code == 201, dec_resp.text
    dec = dec_resp.json()
    assert dec["decision_state"] == "REVIEW_REQUIRED"
    assert "MATERIAL_INCOME_CONFLICT" in dec["reason_codes"]
    assert "INCOMPLETE_EMPLOYMENT_VERIFICATION" in dec["reason_codes"]

    # 8. Decision trace & integrity
    decision_id = dec["id"]
    trace = client.get(f"/api/v1/decisions/{decision_id}/trace", headers=headers)
    assert trace.status_code == 200
    assert len(trace.json()["trace_hash"]) == 64

    integ = client.get(f"/api/v1/decisions/{decision_id}/integrity", headers=headers)
    assert integ.status_code == 200
    assert integ.json()["overall_valid"] is True

    # 9. Evidence graph includes documents, evidence, conflicts, policy checks, and decision
    graph = client.get(f"/api/v1/cases/{case_id}/evidence-graph", headers=headers).json()
    node_types = {n["type"] for n in graph["nodes"]}
    assert {"document", "evidence", "conflict", "policy_check", "decision"}.issubset(node_types)

    # 10. Record outcome & error attribution (never overwrites original decision)
    out = client.post(
        f"/api/v1/decisions/{decision_id}/outcomes",
        headers=headers,
        json={
            "actual_outcome": "INCOME_DISCREPANCY_CONFIRMED",
            "verification_source": "API Test Fixture",
            "is_simulated": True,
            "error_attribution_category": "SOURCE_QUALITY_ERROR",
            "error_attribution_description": "Bank inflows diverged from declared income",
        },
    )
    assert out.status_code == 201
    assert out.json()["predicted_outcome"] == "REVIEW_REQUIRED"
    assert len(out.json()["attributions"]) == 1

    # 11. Analytics overview, calibration, error attribution
    ov = client.get("/api/v1/analytics/overview", headers=headers).json()
    assert ov["metrics"]["total_cases"] >= 1
    assert ov["system_status"]["audit_chain_valid"] is True

    cal = client.get("/api/v1/analytics/calibration", headers=headers).json()
    assert cal["sample_size"] == 1
    assert cal["calibration_status"] == "INSUFFICIENT_DATA"

    err_attr = client.get("/api/v1/analytics/error-attribution", headers=headers).json()
    assert err_attr["total_attributions"] == 1
