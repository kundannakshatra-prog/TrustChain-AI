# TrustChain AI — Database Schema

All 16 tables use UUID primary keys (`sqlalchemy.Uuid(as_uuid=True)`), UTC timestamps, foreign keys, composite indexes, and `organization_id` tenant scoping. JSON columns compile to native PostgreSQL `JSONB` (`JSON().with_variant(JSONB(), "postgresql")`), and financial columns use `NUMERIC(18, 2)` or `NUMERIC(18, 4)`.

## Table Inventory

1. `organizations` — Tenant root (`id`, `name`, `slug`, `is_active`).
2. `users` — Organization-scoped users with Argon2 `password_hash` and `role`.
3. `cases` — Loan assessment cases (`reference_code`, `applicant_name`, `requested_amount NUMERIC(18,2)`, `currency`, `status`, `is_demo`).
4. `documents` — Uploaded files linked to a case (`original_filename`, `safe_filename`, `storage_key`, `mime_type`, `file_size_bytes`, `sha256_hash`, `page_count`, `extraction_status`).
5. `evidence_items` — Extracted or manually entered facts (`field_name`, `category`, `evidence_class`, `value_raw`, `value_numeric NUMERIC(18,4)`, `source_page`, `supporting_snippet`, `extraction_confidence`, `ambiguity_status`, `is_manual`, `verification_status`).
6. `provenance_records` — 1:1 provenance metadata per evidence item (`original_document_hash`, `source_page`, `source_text_reference`, `extraction_method`, `extractor_version`, `transformation_history`, `integrity_hash`).
7. `conflicts` — Detected contradictions (`conflict_type`, `field_name`, `severity`, `status`, `tolerance_applied`, `reviewer_id`, `reviewed_at`, `resolution_rationale`).
8. `conflict_evidence` — Join table linking every `Conflict` to all involved `EvidenceItem` IDs.
9. `missing_requirements` — Policy-driven missing/incomplete evidence records with `reason_code` and `severity`.
10. `policy_versions` — Versioned policies (`policy_key`, `version_number`, `status`, `rules_json`, `content_hash`, `published_at`). Published versions are immutable.
11. `decision_runs` — Executed decisions bound to `policy_version_id` (`decision_state`, `reason_codes`, `policy_checks_json`, `uncertainty_json`, `human_review_status`).
12. `decision_traces` — 1:1 machine-readable JSON trace per `decision_run_id` with canonical `trace_hash`.
13. `audit_events` — Append-only hash-linked sequence (`sequence_number`, `event_type`, `event_payload`, `timestamp`, `previous_event_hash`, `current_event_hash`).
14. `outcomes` — Observed outcomes referencing `decision_run_id` (`actual_outcome`, `predicted_outcome`, `discrepancy_detected`, `verification_source`, `is_simulated`). Never overwrites `decision_runs`.
15. `error_attributions` — Root-cause categories linked to an `Outcome`.
16. `calibration_records` — Snapshots of sample-size-gated calibration metrics (`sample_size`, `calibration_status`, `brier_score`, `expected_calibration_error`).

## Migrations

Managed via Alembic (`alembic.ini`, `database/migrations/env.py`, `database/migrations/versions/71e59cf2158c_initial_schema.py`).
Run `alembic upgrade head` to apply all migrations.
