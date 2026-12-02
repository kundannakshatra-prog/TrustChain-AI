"""Shared pytest fixtures for TrustChain AI backend test suites."""

from collections.abc import Generator
from pathlib import Path
import os

import fitz
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

os.environ["APP_ENV"] = "test"
os.environ["AI_PROVIDER_MODE"] = "deterministic"

from backend.database.base import Base
from backend.database.session import get_db
from backend.dependencies import get_storage
from backend.main import create_app
from backend.models.organization import Organization, User
from backend.policy.versioning import create_policy_draft, default_loan_policy_rules, publish_policy_version
from backend.security import hash_password
from backend.storage.local import LocalStorageBackend


def make_pdf_bytes(lines: list[str]) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    y = 72
    for line in lines:
        page.insert_text((72, y), line, fontsize=11)
        y += 20
    data = doc.tobytes()
    doc.close()
    return data


@pytest.fixture()
def db_session(tmp_path: Path) -> Generator[Session, None, None]:
    db_file = tmp_path / "test_trustchain.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _pragma(conn, _record):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture()
def storage_backend(tmp_path: Path) -> LocalStorageBackend:
    return LocalStorageBackend(tmp_path / "storage")


@pytest.fixture()
def seeded_orgs(db_session: Session) -> dict:
    org_a = Organization(name="Alpha Bank", slug="alpha-bank", is_active=True)
    org_b = Organization(name="Beta Credit", slug="beta-credit", is_active=True)
    db_session.add_all([org_a, org_b])
    db_session.flush()

    user_a = User(
        organization_id=org_a.id,
        email="alice@alpha.org",
        full_name="Alice Analyst",
        password_hash=hash_password("AlphaPass123!"),
        role="admin",
        is_active=True,
    )
    user_b = User(
        organization_id=org_b.id,
        email="bob@beta.org",
        full_name="Bob Auditor",
        password_hash=hash_password("BetaPass123!"),
        role="admin",
        is_active=True,
    )
    db_session.add_all([user_a, user_b])
    db_session.commit()

    draft_a = create_policy_draft(
        db_session,
        organization_id=org_a.id,
        policy_key="loan-assessment-standard",
        name="Alpha Standard Policy",
        description="Default test policy",
        rules_json=default_loan_policy_rules(),
        actor_id=user_a.id,
        is_default=True,
    )
    policy_a = publish_policy_version(db_session, policy=draft_a, actor_id=user_a.id)

    return {
        "org_a": org_a,
        "org_b": org_b,
        "user_a": user_a,
        "user_b": user_b,
        "policy_a": policy_a,
    }


@pytest.fixture()
def client(db_session: Session, storage_backend: LocalStorageBackend) -> Generator[TestClient, None, None]:
    app = create_app()

    def _override_db():
        yield db_session

    def _override_storage():
        return storage_backend

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_storage] = _override_storage

    with TestClient(app) as tc:
        yield tc


def auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
