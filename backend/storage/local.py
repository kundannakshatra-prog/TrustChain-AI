"""Local filesystem storage backend with path traversal protection."""

import hashlib
from pathlib import Path
import re
import uuid

from backend.storage.interface import StorageBackend, StoredObject

SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str) -> str:
    """Convert an untrusted filename into a safe basename without path components."""
    base = Path(filename or "document").name
    cleaned = SAFE_FILENAME_RE.sub("_", base).strip("._")
    if not cleaned:
        cleaned = "document"
    return cleaned[:180]


def compute_sha256(content: bytes) -> str:
    """Compute SHA-256 hex digest for content consistency checks.

    NOTE: A SHA-256 digest verifies byte-level consistency against a previously
    recorded hash; it does NOT prove external source authenticity.
    """
    return hashlib.sha256(content).hexdigest()


class LocalStorageBackend(StorageBackend):
    """Filesystem storage scoped strictly within a configured root directory."""

    def __init__(self, root_dir: Path) -> None:
        self.root_dir = root_dir.resolve()
        self.root_dir.mkdir(parents=True, exist_ok=True)

    def _resolve_safe(self, storage_key: str) -> Path:
        if not storage_key or storage_key.startswith("/") or ".." in Path(storage_key).parts:
            raise ValueError("Invalid storage key")
        target = (self.root_dir / storage_key).resolve()
        try:
            target.relative_to(self.root_dir)
        except ValueError as exc:
            raise ValueError("Path traversal attempt blocked") from exc
        return target

    def save(self, organization_id: str, case_id: str, safe_filename: str, content: bytes) -> StoredObject:
        org_clean = re.sub(r"[^A-Za-z0-9-]+", "", organization_id)
        case_clean = re.sub(r"[^A-Za-z0-9-]+", "", case_id)
        filename_clean = sanitize_filename(safe_filename)
        unique_name = f"{uuid.uuid4().hex}_{filename_clean}"
        storage_key = f"{org_clean}/{case_clean}/{unique_name}"
        target = self._resolve_safe(storage_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        return StoredObject(
            storage_key=storage_key,
            sha256_hash=compute_sha256(content),
            size_bytes=len(content),
        )

    def read(self, storage_key: str) -> bytes:
        target = self._resolve_safe(storage_key)
        if not target.is_file():
            raise FileNotFoundError("Stored document not found")
        return target.read_bytes()

    def delete(self, storage_key: str) -> None:
        target = self._resolve_safe(storage_key)
        if target.is_file():
            target.unlink()

    def exists(self, storage_key: str) -> bool:
        try:
            target = self._resolve_safe(storage_key)
            return target.is_file()
        except ValueError:
            return False
