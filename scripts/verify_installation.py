"""Verify local TrustChain AI installation and core subsystem imports."""

from pathlib import Path
import sys

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))


def main() -> int:
    checks = []
    try:
        from backend.main import app  # noqa: F401
        checks.append(("FastAPI app import", True, "OK"))
    except Exception as exc:
        checks.append(("FastAPI app import", False, str(exc)))

    try:
        import fitz  # noqa: F401
        import networkx  # noqa: F401
        import pandas  # noqa: F401
        from google import genai  # noqa: F401
        checks.append(("Core libraries (PyMuPDF, pandas, NetworkX, google-genai)", True, "OK"))
    except Exception as exc:
        checks.append(("Core libraries", False, str(exc)))

    try:
        from backend.database.session import check_database_connection
        ok = check_database_connection()
        checks.append(("Database connection", ok, "Connected" if ok else "Unavailable"))
    except Exception as exc:
        checks.append(("Database connection", False, str(exc)))

    all_ok = True
    for name, ok, msg in checks:
        mark = "PASS" if ok else "FAIL"
        print(f"[{mark}] {name}: {msg}")
        if not ok:
            all_ok = False
    return 0 if all_ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
