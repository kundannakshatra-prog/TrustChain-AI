# TrustChain AI — Automated Test Report

Generated: 2026-12-02

## Summary

| Suite | Runner | Passed | Failed | Skipped |
|---|---|---:|---:|---:|
| Backend Unit (`tests/unit/`) | pytest 8.3.5 | 12 | 0 | 1 |
| Backend Integration (`tests/integration/`) | pytest 8.3.5 | 1 | 0 | 0 |
| Backend API (`tests/api/`) | pytest 8.3.5 | 2 | 0 | 0 |
| Backend Security (`tests/security/`) | pytest 8.3.5 | 5 | 0 | 0 |
| Frontend Unit/Component (`frontend/src/test/`) | Vitest 3.1.3 | 4 | 0 | 0 |
| Frontend TypeScript + Production Build | `tsc --noEmit` + `next build` | PASS (19/19 routes) | 0 | 0 |
| **Total Automated Tests** | | **24** | **0** | **1** |

*The 1 skipped test (`test_real_gemini_integration`) is intentionally gated behind `RUN_REAL_GEMINI_TESTS=1` and a live `GEMINI_API_KEY`.*

## Verified Coverage

- **AI Provider**: Valid structured output, malformed JSON, missing fields, retry recovery, timeout error, exhausted retries, hallucinated page/snippet grounding checks, and untrusted-content prompt framing.
- **Core Engines**: Audit hash-chain tamper detection, immutable published policies, Decimal normalization, numerical income conflict detection, missing vs. incomplete employment verification, and calibration sample-size safeguards (`INSUFFICIENT_DATA` vs `PRELIMINARY`).
- **API & E2E Lifecycle**: Full case creation -> PDF/CSV/JSON upload -> extraction -> provenance check -> human verification -> manual entry -> conflict/completeness analysis -> deterministic policy evaluation (`REVIEW_REQUIRED`) -> decision trace -> integrity verification -> outcome recording -> error attribution -> analytics.
- **Security**: Cross-tenant organization isolation, spoofed PDF magic-byte rejection, disallowed file extension rejection, path traversal blocking, cookie CSRF double-submit enforcement, Argon2 password hashing, and log secret redaction.
- **Frontend**: Landing page rendering, login form demo autofill, API error handling, and calibration sample-size withholding UI.
