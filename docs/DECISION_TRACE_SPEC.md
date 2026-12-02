# TrustChain AI — Decision Trace Specification

Schema Version: `1.0.0`  
Generator: `backend/decisions/trace_builder.py`

## Structure

Every `DecisionRun` produces a 1:1 `DecisionTrace` stored in PostgreSQL `JSONB` with a canonical SHA-256 `trace_hash`:

```json
{
  "schema_version": "1.0.0",
  "generated_at": "UTC ISO-8601 timestamp",
  "disclaimer": "Engineering demonstration decision trace...",
  "decision": {
    "decision_id": "UUID",
    "case_id": "UUID",
    "case_reference": "TC-DEMO-2026-001",
    "decision_state": "REVIEW_REQUIRED",
    "reason_codes": ["MATERIAL_INCOME_CONFLICT", "INCOMPLETE_EMPLOYMENT_VERIFICATION"],
    "summary": "...",
    "human_review_status": "REQUIRED",
    "is_demo": true
  },
  "policy": {
    "policy_version_id": "UUID",
    "policy_key": "loan-assessment-standard",
    "version_number": 1,
    "content_hash": "SHA-256 hex",
    "published_at": "UTC ISO-8601"
  },
  "documents": [],
  "evidence": [],
  "validation": {},
  "conflicts": [],
  "missing_requirements": [],
  "policy_checks": [],
  "uncertainty": {}
}
```

## Verification

`GET /api/v1/decisions/{decision_id}/integrity` recomputes `canonical_hash(trace_payload)` and verifies:
1. `recomputed_trace_hash == trace.trace_hash`
2. Full organization `audit_events` hash-chain continuity (`verify_organization_audit_chain`).
