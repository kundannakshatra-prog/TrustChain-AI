# TrustChain AI — Architecture Documentation

## Design Philosophy

TrustChain AI is implemented as a **modular monolith** with strict service boundaries. It avoids unnecessary distributed infrastructure (no Kubernetes, Kafka, or microservice sprawl) while maintaining clean separation between:

1. **AI Extraction (`backend/ai/`)**: Untrusted document parsing + structured claim extraction via `AIProvider` (`GeminiProvider` or `DeterministicFallbackProvider`). Never approves or rejects a case.
2. **Evidence Intelligence (`backend/evidence/`)**: Upload validation, Decimal normalization, SHA-256 provenance tracking, structural validation, field-tolerance conflict detection, and policy-driven completeness checking.
3. **Policy Governance (`backend/policy/`)**: Schema-validated, organization-scoped, versioned policies that become immutable upon publication.
4. **Decision Orchestration (`backend/decisions/`)**: 13-stage deterministic pipeline generating a canonical machine-readable `DecisionTrace`, multi-dimensional `UncertaintyIndicators`, and a NetworkX-backed evidence DAG.
5. **Audit & Integrity (`backend/audit/`)**: Append-only, canonically serialized SHA-256 hash-linked event store.
6. **Outcome Feedback & Calibration (`backend/feedback/`)**: Non-mutating outcome recording, 7-category error attribution, and sample-size-gated calibration analytics.

## 13-Stage Decision Pipeline

Implemented in `backend/decisions/orchestrator.py`:

1. Load organization-scoped `Case`.
2. Load `EvidenceItem` records and uploaded `Document` records.
3. Validate evidence structural integrity and numeric bounds.
4. Load linked `ProvenanceRecord` entries.
5. Execute deterministic `detect_case_conflicts()` with policy-configured tolerances.
6. Execute `evaluate_completeness()` against policy-required evidence rules.
7. Load immutable published `PolicyVersion`.
8. Run `run_policy_engine()` using `Decimal` arithmetic.
9. Compute 5 independent uncertainty dimensions (`extraction_confidence`, `evidence_completeness`, `source_reliability`, `conflict_severity`, `outcome_calibration`).
10. Create `DecisionRun` and update case status.
11. Build canonical `DecisionTrace` JSON payload and compute `trace_hash`.
12. Append hash-linked `DECISION_EXECUTED` event to `audit_events`.
13. Commit transaction atomically.

## Frontend Architecture

- **Public Marketing Routes (`frontend/src/app/(marketing)/`)**: `/`, `/problem`, `/solution`, `/architecture`, `/how-it-works`, `/technology`, `/demo`.
- **Authenticated Workspace (`frontend/src/app/(application)/`)**: `/dashboard`, `/cases`, `/cases/[id]`, `/evidence`, `/decisions/[id]`, `/audit`, `/outcomes`, `/calibration`, `/policies`, `/settings`.
- **Typed API Client (`frontend/src/lib/api.ts`)**: Single authoritative client consuming `/api/v1/*` with structured `ApiError` handling.
