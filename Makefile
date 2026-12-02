.PHONY: setup-backend setup-frontend migrate seed run-backend run-frontend test test-backend test-frontend docker-up docker-down verify

setup-backend:
	uv venv --python 3.12 .venv
	uv pip install --python .venv/bin/python -e ".[dev]"

setup-frontend:
	cd frontend && npm install

migrate:
	.venv/bin/alembic upgrade head

seed:
	.venv/bin/python scripts/seed_demo.py

run-backend:
	.venv/bin/uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

run-frontend:
	cd frontend && npm run dev

test-backend:
	.venv/bin/pytest tests/unit tests/integration tests/api tests/security -v

test-frontend:
	cd frontend && npm test

test: test-backend test-frontend

docker-up:
	docker compose up -d --build

docker-down:
	docker compose down

verify:
	.venv/bin/python scripts/verify_installation.py
