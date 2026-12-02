"""AI provider abstraction and strict extraction schemas."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator


class AIProviderError(Exception):
    """Base error for AI provider failures."""


class AITimeoutError(AIProviderError):
    """Raised when an AI provider request exceeds configured timeout."""


class AIValidationError(AIProviderError):
    """Raised when provider output fails strict Pydantic schema validation."""


class ExtractedFactSchema(BaseModel):
    """Strict schema for a single extracted fact from an untrusted document."""

    field_name: str = Field(..., min_length=1, max_length=128)
    category: str = Field(default="general", max_length=64)
    extracted_value: str | int | float | bool
    value_type: Literal["string", "number", "currency", "date", "boolean", "json"] = "string"
    currency: str | None = Field(default=None, max_length=10)
    source_document: str = Field(..., min_length=1, max_length=255)
    page_number: int | None = Field(default=None, ge=1)
    supporting_text_snippet: str = Field(default="", max_length=1000)
    extraction_confidence: float = Field(..., ge=0.0, le=1.0)
    extraction_method: str = Field(default="llm_structured", max_length=64)
    warnings: list[str] = Field(default_factory=list)
    ambiguity_status: Literal["CLEAR", "AMBIGUOUS", "UNVERIFIED"] = "CLEAR"

    @field_validator("field_name")
    @classmethod
    def normalize_field_name(cls, v: str) -> str:
        return v.strip().lower().replace(" ", "_")


class ExtractionResponseSchema(BaseModel):
    """Strict structured response returned by an AI provider."""

    facts: list[ExtractedFactSchema] = Field(default_factory=list)
    document_warnings: list[str] = Field(default_factory=list)
    model_name: str = "unknown"
    usage: dict[str, Any] = Field(default_factory=dict)


@dataclass(frozen=True)
class DocumentPageText:
    page_number: int
    text: str


@dataclass(frozen=True)
class ExtractionRequest:
    document_name: str
    document_type: str
    pages: list[DocumentPageText]
    structured_records: list[dict[str, Any]] = field(default_factory=list)


class AIProvider(ABC):
    """Abstract interface for AI-powered evidence extraction."""

    provider_name: str = "abstract"
    extractor_version: str = "1.0.0"

    @abstractmethod
    def extract_evidence(self, request: ExtractionRequest) -> ExtractionResponseSchema:
        """Extract structured evidence facts from document content."""
