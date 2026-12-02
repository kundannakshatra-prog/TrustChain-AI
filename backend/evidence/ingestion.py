"""Document upload validation and safe content parsing (PDF, CSV, JSON)."""

from dataclasses import dataclass, field
import io
import json
from typing import Any

import fitz  # PyMuPDF
import pandas as pd

from backend.ai.provider import DocumentPageText

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "text/csv",
    "application/csv",
    "application/json",
    "text/plain",
}

ALLOWED_EXTENSIONS = {".pdf", ".csv", ".json"}


class DocumentValidationError(ValueError):
    """Raised when an uploaded document fails size, signature, or format validation."""


@dataclass
class ParsedDocument:
    pages: list[DocumentPageText] = field(default_factory=list)
    structured_records: list[dict[str, Any]] = field(default_factory=list)
    page_count: int | None = None


def validate_upload_file(
    *,
    filename: str,
    mime_type: str,
    content: bytes,
    max_size_bytes: int,
) -> str:
    """Validate file size, extension, MIME type, and file signature (magic bytes).

    Returns normalized canonical MIME type.
    """
    if not content:
        raise DocumentValidationError("Uploaded file is empty")
    if len(content) > max_size_bytes:
        raise DocumentValidationError(
            f"File exceeds maximum allowed size of {max_size_bytes // (1024 * 1024)} MB"
        )

    lower_name = (filename or "").lower()
    ext = ""
    for allowed_ext in ALLOWED_EXTENSIONS:
        if lower_name.endswith(allowed_ext):
            ext = allowed_ext
            break
    if not ext:
        raise DocumentValidationError("Unsupported file extension. Allowed: .pdf, .csv, .json")

    norm_mime = (mime_type or "").split(";")[0].strip().lower()
    if norm_mime and norm_mime not in ALLOWED_MIME_TYPES and norm_mime != "application/octet-stream":
        raise DocumentValidationError(f"Unsupported MIME type: {norm_mime}")

    # File-signature / structural validation
    if ext == ".pdf":
        if not content.startswith(b"%PDF-"):
            raise DocumentValidationError("Invalid PDF signature: file header does not start with %PDF-")
        return "application/pdf"

    if ext == ".json":
        try:
            text = content.decode("utf-8")
            parsed = json.loads(text)
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise DocumentValidationError("Invalid JSON file content") from exc
        if not isinstance(parsed, (dict, list)):
            raise DocumentValidationError("JSON document must be an object or array of objects")
        return "application/json"

    if ext == ".csv":
        try:
            text = content.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise DocumentValidationError("CSV file must be valid UTF-8 text") from exc
        if "\x00" in text:
            raise DocumentValidationError("CSV file contains invalid binary null bytes")
        return "text/csv"

    raise DocumentValidationError("Unsupported document type")


def parse_document_content(content: bytes, mime_type: str, filename: str) -> ParsedDocument:
    """Safely parse PDF, CSV, or JSON document bytes into pages or structured records."""
    if mime_type == "application/pdf" or filename.lower().endswith(".pdf"):
        try:
            doc = fitz.open(stream=content, filetype="pdf")
        except Exception as exc:
            raise DocumentValidationError("Unable to parse PDF document safely") from exc
        try:
            pages: list[DocumentPageText] = []
            for idx in range(len(doc)):
                page_text = doc[idx].get_text("text") or ""
                pages.append(DocumentPageText(page_number=idx + 1, text=page_text.strip()))
            return ParsedDocument(pages=pages, page_count=len(doc))
        finally:
            doc.close()

    if mime_type == "text/csv" or filename.lower().endswith(".csv"):
        try:
            df = pd.read_csv(io.BytesIO(content))
        except Exception as exc:
            raise DocumentValidationError("Unable to parse CSV file: malformed headers or rows") from exc
        if df.empty or len(df.columns) == 0:
            raise DocumentValidationError("CSV file has no data rows or columns")
        if any(str(col).startswith("Unnamed:") for col in df.columns):
            raise DocumentValidationError("CSV file contains unnamed or malformed header columns")
        records = df.where(pd.notnull(df), None).to_dict(orient="records")
        return ParsedDocument(structured_records=records, page_count=None)

    if mime_type == "application/json" or filename.lower().endswith(".json"):
        try:
            payload = json.loads(content.decode("utf-8"))
        except Exception as exc:
            raise DocumentValidationError("Unable to parse JSON document") from exc
        if isinstance(payload, dict):
            # Flatten nested "facts" or "fields" dict if provided, otherwise treat object as a single record
            if isinstance(payload.get("records"), list):
                records = [r for r in payload["records"] if isinstance(r, dict)]
            elif isinstance(payload.get("fields"), dict):
                records = [payload["fields"]]
            else:
                records = [payload]
        elif isinstance(payload, list):
            records = [r for r in payload if isinstance(r, dict)]
        else:
            raise DocumentValidationError("JSON document must contain an object or list of objects")
        if not records:
            raise DocumentValidationError("JSON document contained no structured records")
        return ParsedDocument(structured_records=records, page_count=None)

    raise DocumentValidationError(f"Unsupported mime type for parsing: {mime_type}")
