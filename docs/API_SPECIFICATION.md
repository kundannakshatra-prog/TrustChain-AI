# TrustChain AI — API Specification

Base path: `/api/v1`  
Interactive OpenAPI documentation: `GET /docs` and `GET /api/v1/openapi.json`

## Error Format

All HTTP errors return a consistent JSON structure without stack traces or secrets:

```json
{
  "error": {
    "code": "HTTP_404",
    "message": "Case not found",
    "details": null
  }
}
```

## Endpoint Inventory

### System & Public Demo
- `GET /api/v1/health` — Liveness probe.
- `GET /api/v1/ready` — Readiness probe verifying database connectivity and AI provider status.
- `GET /api/v1/demo/scenario` — Read-only snapshot of the seeded synthetic demonstration case.
- `POST /api/v1/demo/reset` — Reset and replay the seeded synthetic demonstration lifecycle.

### Authentication
- `POST /api/v1/auth/login` — Authenticate with email/password; sets HttpOnly JWT cookie + CSRF cookie and returns Bearer token. Rate-limited.
- `GET /api/v1/auth/me` — Return current authenticated user and organization.
- `POST /api/v1/auth/logout` — Clear authentication cookies.

### Cases
- `POST /api/v1/cases` — Create a new organization-scoped case.
- `GET /api/v1/cases` — Paginated case list with `search`, `status`, `page`, `page_size`.
- `GET /api/v1/cases/{case_id}` — Fetch single case (organization-isolated).
- `PATCH /api/v1/cases/{case_id}` — Update case fields.

### Documents
- `POST /api/v1/cases/{case_id}/documents` — Upload PDF, CSV, or JSON (validated size, MIME, magic bytes, safe filename, SHA-256).
- `GET /api/v1/cases/{case_id}/documents` — List case documents.
- `GET /api/v1/documents/{document_id}` — Fetch document metadata.
- `POST /api/v1/documents/{document_id}/extract` — Parse and extract grounded evidence items + provenance records.

### Evidence & Provenance
- `GET /api/v1/cases/{case_id}/evidence` — List extracted and manual evidence items.
- `POST /api/v1/cases/{case_id}/evidence/manual` — Record manual structured evidence (`is_manual=true`).
- `GET /api/v1/evidence/{evidence_id}/provenance` — Retrieve provenance record with live SHA-256 consistency check.
- `POST /api/v1/evidence/{evidence_id}/verify` — Record human verification status and notes.

### Analysis, Conflicts & Evidence Graph
- `POST /api/v1/cases/{case_id}/analyze` — Run validation, conflict detection, and completeness analysis.
- `GET /api/v1/cases/{case_id}/conflicts` — List case conflicts with involved `evidence_ids`.
- `PATCH /api/v1/conflicts/{conflict_id}` — Record human review (`UNDER_REVIEW`, `RESOLVED`, `DISMISSED`) with mandatory rationale.
- `GET /api/v1/cases/{case_id}/missing-requirements` — List missing/incomplete policy requirements.
- `GET /api/v1/cases/{case_id}/evidence-graph` — Return NetworkX-generated DAG nodes & edges for React Flow.

### Policies
- `GET /api/v1/policies` — List organization policy versions.
- `POST /api/v1/policies` — Create a schema-validated policy `DRAFT`.
- `POST /api/v1/policies/{policy_id}/publish` — Publish a `DRAFT` as an immutable `PUBLISHED` version.

### Decisions, Traces & Audit
- `POST /api/v1/cases/{case_id}/decisions` — Execute 13-stage deterministic decision pipeline.
- `GET /api/v1/cases/{case_id}/decisions` — List decision runs for a case.
- `GET /api/v1/decisions/{decision_id}` — Retrieve decision run.
- `GET /api/v1/decisions/{decision_id}/trace` — Retrieve machine-readable JSON decision trace.
- `GET /api/v1/decisions/{decision_id}/integrity` — Verify trace SHA-256 hash and organization audit chain.
- `GET /api/v1/audit/events` — List hash-linked audit events with chain verification status.
- `GET /api/v1/audit/verify` — Verify organization audit hash chain.

### Outcomes & Analytics
- `POST /api/v1/decisions/{decision_id}/outcomes` — Record actual/simulated outcome and optional error attribution.
- `GET /api/v1/decisions/{decision_id}/outcomes` — List outcomes for a decision.
- `GET /api/v1/outcomes` — List organization outcomes.
- `GET /api/v1/analytics/overview` — Dashboard KPIs, recent decisions, activity, and system integrity.
- `GET /api/v1/analytics/calibration` — Sample-size-gated calibration analytics.
- `GET /api/v1/analytics/error-attribution` — Error attribution category counts and shares.
