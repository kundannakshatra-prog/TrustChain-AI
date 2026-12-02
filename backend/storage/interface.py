"""Storage abstraction interface."""

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class StoredObject:
    storage_key: str
    sha256_hash: str
    size_bytes: int


class StorageBackend(ABC):
    """Abstract storage interface for uploaded documents."""

    @abstractmethod
    def save(self, organization_id: str, case_id: str, safe_filename: str, content: bytes) -> StoredObject:
        """Persist bytes safely and return storage metadata."""

    @abstractmethod
    def read(self, storage_key: str) -> bytes:
        """Read bytes for a previously stored object."""

    @abstractmethod
    def delete(self, storage_key: str) -> None:
        """Delete a stored object if it exists."""

    @abstractmethod
    def exists(self, storage_key: str) -> bool:
        """Return True if the stored object exists."""
