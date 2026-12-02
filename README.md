# TrustChain AI — Self-Auditing AI Decision Engine (SNH-AI-05)

TrustChain AI is an independent enterprise AI decision-auditing platform built around four non-negotiable engineering principles:

- **NO DECISION WITHOUT EVIDENCE.**
- **NO EVIDENCE WITHOUT PROVENANCE.**
- **NO CONFIDENCE WITHOUT MEASUREMENT.**
- **NO OUTCOME WITHOUT FEEDBACK.**

Initial domain: **Loan application assessment** (engineering demonstration—not a production credit-scoring model or regulatory compliance certification).

## Architecture Summary

- **Frontend**: Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Lucide icons, React Flow (`@xyflow/react`), Recharts, React Hook Form, Zod, and a typed API client.
- **Backend**: Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, PyMuPDF, pandas, NetworkX, and the Google Gen AI SDK (`google-genai`).
- **Database**: PostgreSQL 16 (UUID primary keys, JSONB traces, NUMERIC financial columns) with SQLite local development fallback when Docker/Postgres is unavailable.
- **Separation of Concerns**: Gemini extracts grounded claims from untrusted documents; deterministic Python services handle Decimal calculations, conflict detection, completeness checks, immutable policy evaluation, decision trace generation, and hash-linked audit logging.

## Quick Start

### Option A: Docker Compose (Recommended — Includes PostgreSQL 16)

```bash
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env to enable live Gemini extraction
docker compose up -d --build
```

Then seed the synthetic demonstration scenario:

```bash
docker compose exec backend python scripts/seed_demo.py --reset
```

### Option B: Local Development (Python 3.12 + Node 24)

```bash
# 1. Backend setup
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -e ".[dev]"

# 2. Configure environment
cp .env.example .env
# If PostgreSQL is running locally, use DATABASE_URL from .env.example.
# For zero-dependency local dev without Postgres, set:
#   DATABASE_URL=sqlite:///./trustchain_dev.db

# 3. Run migrations and seed demo
DATABASE_URL=sqlite:///./trustchain_dev.db .venv/bin/alembic upgrade head
DATABASE_URL=sqlite:///./trustchain_dev.db .venv/bin/python scripts/seed_demo.py --reset

# 4. Start backend (port 8000)
DATABASE_URL=sqlite:///./trustchain_dev.db .venv/bin/uvicorn backend.main:app --reload --port 8000

# 5. Start frontend (port 3000)
cd frontend && npm install && npm run dev
```

## Enabling Google Gemini Extraction

Set `GEMINI_API_KEY` and (optionally) `GEMINI_MODEL=gemini-2.5-flash` in `.env` (never commit `.env` and never expose `GEMINI_API_KEY` to the frontend). When `GEMINI_API_KEY` is absent and `AI_PROVIDER_MODE=auto`, TrustChain AI automatically uses the deterministic parser fallback so all workflows remain testable offline.

## Demo Account

- **Email**: `analyst@trustchain.demo`
- **Password**: `TrustChainDemo2026!`
- **Public Live Demo URL**: `http://localhost:3000/demo`
- **Application Dashboard**: `http://localhost:3000/dashboard`
- **API Docs (Swagger)**: `http://localhost:8000/docs`

## Running Tests

```bash
# Backend unit, integration, API, and security tests
.venv/bin/pytest tests/unit tests/integration tests/api tests/security -v

# Frontend Vitest + React Testing Library tests
cd frontend && npm test
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Specification](docs/API_SPECIFICATION.md)
- [Security Model](docs/SECURITY_MODEL.md)
- [AI Extraction Spec](docs/AI_EXTRACTION_SPEC.md)
- [Decision Trace Spec](docs/DECISION_TRACE_SPEC.md)
- [Demo Script](docs/DEMO_SCRIPT.md)
- [Test Report](docs/TEST_REPORT.md)
- [Build Completion Report](docs/BUILD_COMPLETION_REPORT.md)
