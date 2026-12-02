"""Integration test for the complete seeded end-to-end demonstration lifecycle."""

from pathlib import Path
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from backend.database.base import Base
from backend.database.session import get_db
from backend.dependencies import get_storage
from backend.main import create_app
from backend.storage.local import LocalStorageBackend
import scripts.seed_demo as seed_mod


def test_seeded_demo_scenario_end_to_end(tmp_path: Path, monkeypatch) -> None:
    db_file = tmp_path / "demo_e2e.db"
    test_engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})

    @event.listens_for(test_engine, "connect")
    def _pragma(conn, _record):
        cur = conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(bind=test_engine)
    TestSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    storage = LocalStorageBackend(tmp_path / "demo_storage")

    monkeypatch.setattr(seed_mod, "engine", test_engine)
    monkeypatch.setattr(seed_mod, "SessionLocal", TestSession)
    monkeypatch.setattr(seed_mod, "LocalStorageBackend", lambda _dir: storage)

    seeded = seed_mod.seed_demo_environment(reset=True)
    assert seeded["status"] == "seeded"
    assert seeded["decision_state"] == "REVIEW_REQUIRED"
    assert "MATERIAL_INCOME_CONFLICT" in seeded["reason_codes"]
    assert "INCOMPLETE_EMPLOYMENT_VERIFICATION" in seeded["reason_codes"]
    assert seeded["audit_chain_valid"] is True

    app = create_app()

    def _override_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_storage] = lambda: storage

    with TestClient(app) as client:
        demo_resp = client.get("/api/v1/demo/scenario")
        assert demo_resp.status_code == 200
        payload = demo_resp.json()
        assert payload["seeded"] is True
        assert payload["case"]["applicant_name"] == "Aarav Kulkarni"
        assert payload["decision"]["decision_state"] == "REVIEW_REQUIRED"
        assert payload["audit_integrity"]["valid"] is True
        assert len(payload["documents"]) == 3
        assert len(payload["conflicts"]) >= 1
        assert len(payload["missing_requirements"]) >= 1
        assert len(payload["outcomes"]) == 1
        assert payload["outcomes"][0]["is_simulated"] is True
        assert payload["calibration"]["calibration_status"] == "INSUFFICIENT_DATA"
        assert payload["evidence_graph"]["stats"]["is_dag"] is True

    test_engine.dispose()
