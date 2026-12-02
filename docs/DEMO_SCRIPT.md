# TrustChain AI — Demonstration Script

## Synthetic Scenario (Fictional Data)

- **Applicant**: Aarav Kulkarni (`TC-DEMO-2026-001`)
- **Requested Loan**: ₹5,00,000 (Home Renovation)
- **Documents**:
  1. `application_declaration.pdf` — Declares monthly income of **₹80,000**, identity verified, existing obligations ₹12,000.
  2. `bank_statement_q3.pdf` — Average monthly credit of **₹52,000** (-35% variance vs declared).
  3. `employment_letter.pdf` — Employer monthly salary of **₹76,000**, employment verification status **INCOMPLETE**.

## Walkthrough Steps

1. **Seed or Reset**: Run `DATABASE_URL=sqlite:///./trustchain_dev.db .venv/bin/python scripts/seed_demo.py --reset` (or click **Reset & Replay Demo** on `http://localhost:3000/demo`).
2. **Public Live Demo (`/demo`)**: Inspect the live backend-backed case, detected income discrepancy (`NUMERICAL_DISCREPANCY`, `CRITICAL`), incomplete employment verification (`INCOMPLETE_EMPLOYMENT_VERIFICATION`), interactive React Flow evidence graph, `REVIEW_REQUIRED` decision, verified audit chain, simulated observed outcome, and `INSUFFICIENT_DATA` calibration safeguard.
3. **Sign In (`/login`)**: Click **Autofill** (`analyst@trustchain.demo` / `TrustChainDemo2026!`) and sign in.
4. **Dashboard (`/dashboard`)**: Review live backend KPIs, system integrity status, recent decisions, and hash-linked processing activity.
5. **Case Workspace (`/cases` → `TC-DEMO-2026-001`)**:
   - Inspect extracted evidence items and click **Inspect Provenance** to verify SHA-256 hashes.
   - Upload a new PDF/CSV/JSON document from `examples/sample_documents/` or record manual structured evidence.
   - Open **Conflicts & Missing** to record a human review rationale.
   - Open **Evidence Graph** to click nodes and inspect underlying record IDs.
   - Execute a fresh policy decision and open **Decision Explorer** (`/decisions/[id]`) to view the 5 independent uncertainty dimensions and export the JSON trace.
6. **Audit, Outcomes, Calibration & Policies**: Inspect `/audit` (hash chain + JSON export), `/outcomes` (append observed outcome + attribution), `/calibration` (sample-size safeguard + charts), and `/policies` (create draft and publish immutable version).
