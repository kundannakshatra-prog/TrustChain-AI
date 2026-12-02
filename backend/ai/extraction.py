"""Deterministic fallback extractor and grounded extraction orchestration."""

from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import logging
import re
from typing import Any
import uuid

from sqlalchemy.orm import Session

from backend.ai.gemini_provider import GeminiProvider
from backend.ai.provider import (
    AIProvider,
    AIProviderError,
    DocumentPageText,
    ExtractedFactSchema,
    ExtractionRequest,
    ExtractionResponseSchema,
)
from backend.audit.event_store import append_audit_event
from backend.config import Settings, get_settings
from backend.evidence.ingestion import parse_document_content
from backend.evidence.normalization import normalize_extracted_value
from backend.evidence.provenance import create_provenance_record
from backend.models.case import Document
from backend.models.evidence import EvidenceItem
from backend.storage.interface import StorageBackend

logger = logging.getLogger(__name__)

# Deterministic regex patterns for structured loan documents when Gemini is not configured.
_TEXT_PATTERNS: list[tuple[str, str, str, str | None, re.Pattern[str]]] = [
    (
        "applicant_name",
        "identity",
        "string",
        None,
        re.compile(r"(?:Applicant Name|Account Holder|Employee Name|Full Name)\s*[:\-]\s*([A-Za-z][A-Za-z .'-]{1,80})", re.I),
    ),
    (
        "identity_document_number",
        "identity",
        "string",
        None,
        re.compile(r"(?:PAN|ID Number|Identity Document|National ID)\s*[:\-]\s*([A-Z0-9\-]{5,30})", re.I),
    ),
    (
        "identity_verified",
        "identity",
        "boolean",
        None,
        re.compile(r"Identity Verification Status\s*[:\-]\s*(VERIFIED|CONFIRMED|TRUE|PENDING|INCOMPLETE|FALSE)", re.I),
    ),
    (
        "declared_monthly_income",
        "income",
        "currency",
        "INR",
        re.compile(r"Declared Monthly Income\s*[:\-]\s*(?:INR|Rs\.?|₹|\$)?\s*([\d,]+(?:\.\d{1,2})?)", re.I),
    ),
    (
        "bank_average_monthly_income",
        "income",
        "currency",
        "INR",
        re.compile(r"(?:Average Monthly (?:Income|Credit|Deposit)|Bank Average Monthly Income)\s*[:\-]\s*(?:INR|Rs\.?|₹|\$)?\s*([\d,]+(?:\.\d{1,2})?)", re.I),
    ),
    (
        "employer_monthly_income",
        "income",
        "currency",
        "INR",
        re.compile(r"(?:Employer Monthly (?:Income|Salary)|Gross Monthly Salary|Monthly Salary)\s*[:\-]\s*(?:INR|Rs\.?|₹|\$)?\s*([\d,]+(?:\.\d{1,2})?)", re.I),
    ),
    (
        "monthly_existing_obligations",
        "obligations",
        "currency",
        "INR",
        re.compile(r"(?:Existing Monthly Obligations|Monthly EMI|Total Monthly Obligations)\s*[:\-]\s*(?:INR|Rs\.?|₹|\$)?\s*([\d,]+(?:\.\d{1,2})?)", re.I),
    ),
    (
        "employer_name",
        "employment",
        "string",
        None,
        re.compile(r"(?:Employer Name|Company Name|Organization)\s*[:\-]\s*([A-Za-z0-9 &.,'-]{2,100})", re.I),
    ),
    (
        "employment_verification_status",
        "employment",
        "string",
        None,
        re.compile(r"Employment Verification Status\s*[:\-]\s*(VERIFIED|COMPLETE|INCOMPLETE|PENDING|UNVERIFIED)", re.I),
    ),
    (
        "employment_status",
        "employment",
        "string",
        None,
        re.compile(r"Employment Status\s*[:\-]\s*(FULL_TIME|PART_TIME|CONTRACT|SELF_EMPLOYED|UNEMPLOYED|ACTIVE)", re.I),
    ),
    (
        "statement_period_end",
        "bank_statement",
        "date",
        None,
        re.compile(r"(?:Statement Period End|Statement Date|As Of Date)\s*[:\-]\s*(\d{4}-\d{2}-\d{2})", re.I),
    ),
]


class DeterministicFallbackProvider(AIProvider):
    """Deterministic parser-based extractor used when GEMINI_API_KEY is absent or in test mode."""

    provider_name = "deterministic_fallback"
    extractor_version = "deterministic-parser-v1"

    def extract_evidence(self, request: ExtractionRequest) -> ExtractionResponseSchema:
        facts: list[ExtractedFactSchema] = []
        warnings: list[str] = []

        # Structured records (CSV / JSON)
        if request.structured_records:
            for idx, record in enumerate(request.structured_records, start=1):
                for key, val in record.items():
                    if val is None or str(val).strip() == "":
                        continue
                    norm_key = str(key).strip().lower().replace(" ", "_")
                    category = _infer_category(norm_key)
                    value_type, currency = _infer_type_and_currency(norm_key, val)
                    facts.append(
                        ExtractedFactSchema(
                            field_name=norm_key,
                            category=category,
                            extracted_value=val if isinstance(val, (str, int, float, bool)) else str(val),
                            value_type=value_type,
                            currency=currency,
                            source_document=request.document_name,
                            page_number=None,
                            supporting_text_snippet=f"Row {idx}: {key}={val}",
                            extraction_confidence=0.95,
                            extraction_method="structured_parser",
                            warnings=[],
                            ambiguity_status="CLEAR",
                        )
                    )
            return ExtractionResponseSchema(
                facts=facts,
                document_warnings=warnings,
                model_name="deterministic-structured-parser",
                usage={"mode": "deterministic"},
            )

        # Page-based text extraction (PDF / text)
        for page in request.pages:
            for field_name, category, value_type, currency, pattern in _TEXT_PATTERNS:
                match = pattern.search(page.text)
                if not match:
                    continue
                raw_val = match.group(1).strip()
                snippet = match.group(0).strip()
                extracted_val: str | int | float | bool = raw_val
                ambiguity = "CLEAR"
                fact_warnings: list[str] = []

                if value_type == "currency":
                    cleaned_num = raw_val.replace(",", "")
                    try:
                        extracted_val = float(Decimal(cleaned_num))
                    except InvalidOperation:
                        ambiguity = "AMBIGUOUS"
                        fact_warnings.append("Could not parse numeric currency value cleanly")
                elif value_type == "boolean":
                    upper = raw_val.upper()
                    extracted_val = upper in {"VERIFIED", "CONFIRMED", "TRUE"}
                    if upper in {"PENDING", "INCOMPLETE"}:
                        ambiguity = "AMBIGUOUS"
                        fact_warnings.append("Verification reported as incomplete or pending")
                elif field_name == "employment_verification_status" and raw_val.upper() in {"INCOMPLETE", "PENDING", "UNVERIFIED"}:
                    ambiguity = "AMBIGUOUS"
                    fact_warnings.append("Employment verification is incomplete")

                facts.append(
                    ExtractedFactSchema(
                        field_name=field_name,
                        category=category,
                        extracted_value=extracted_val,
                        value_type=value_type,
                        currency=currency,
                        source_document=request.document_name,
                        page_number=page.page_number,
                        supporting_text_snippet=snippet,
                        extraction_confidence=0.90 if ambiguity == "CLEAR" else 0.72,
                        extraction_method="deterministic_pattern",
                        warnings=fact_warnings,
                        ambiguity_status=ambiguity,
                    )
                )

        if not facts:
            warnings.append("No recognized structured fields matched deterministic patterns")

        return ExtractionResponseSchema(
            facts=facts,
            document_warnings=warnings,
            model_name="deterministic-pattern-extractor",
            usage={"mode": "deterministic"},
        )


def _infer_category(field_name: str) -> str:
    if any(k in field_name for k in ("income", "salary", "credit", "deposit")):
        return "income"
    if any(k in field_name for k in ("employ", "company")):
        return "employment"
    if any(k in field_name for k in ("identity", "pan", "applicant", "name", "dob")):
        return "identity"
    if any(k in field_name for k in ("obligation", "emi", "debt", "liability")):
        return "obligations"
    if any(k in field_name for k in ("bank", "statement", "balance")):
        return "bank_statement"
    return "general"


def _infer_type_and_currency(field_name: str, val: Any) -> tuple[str, str | None]:
    if isinstance(val, bool):
        return "boolean", None
    if any(k in field_name for k in ("income", "salary", "obligation", "emi", "amount", "balance")):
        return "currency", "INR"
    if "date" in field_name or field_name.endswith("_end") or field_name.endswith("_start"):
        return "date", None
    if isinstance(val, (int, float)):
        return "number", None
    return "string", None


def resolve_ai_provider(settings: Settings | None = None) -> AIProvider:
    """Select GeminiProvider when configured and enabled, otherwise deterministic fallback."""
    cfg = settings or get_settings()
    if cfg.ai_provider_mode == "deterministic":
        return DeterministicFallbackProvider()
    if cfg.gemini_configured:
        return GeminiProvider(cfg)
    if cfg.ai_provider_mode == "gemini":
        raise AIProviderError("AI_PROVIDER_MODE=gemini requires GEMINI_API_KEY")
    return DeterministicFallbackProvider()


def verify_grounding(fact: ExtractedFactSchema, pages: list[DocumentPageText], structured_records: list[dict[str, Any]]) -> ExtractedFactSchema:
    """Verify that page numbers and supporting snippets are grounded in actual source content.

    Prevents hallucinated page numbers or fabricated claims from being marked CLEAR.
    """
    warnings = list(fact.warnings)
    ambiguity = fact.ambiguity_status
    page_num = fact.page_number

    if pages:
        valid_pages = {p.page_number: p.text for p in pages}
        if page_num is not None and page_num not in valid_pages:
            warnings.append(
                f"Hallucinated page reference ({page_num}) outside document page range 1..{len(pages)}; cleared."
            )
            page_num = None
            ambiguity = "UNVERIFIED"
        elif page_num is not None and fact.supporting_text_snippet:
            page_text_norm = " ".join(valid_pages[page_num].lower().split())
            snippet_norm = " ".join(fact.supporting_text_snippet.lower().split())
            if snippet_norm and snippet_norm not in page_text_norm:
                warnings.append("Supporting snippet could not be matched verbatim on referenced page.")
                ambiguity = "UNVERIFIED"
        elif not fact.supporting_text_snippet:
            warnings.append("Missing supporting text snippet for extracted claim.")
            ambiguity = "UNVERIFIED"
    elif structured_records:
        # Structured JSON/CSV: ensure no fabricated page number
        if page_num is not None:
            warnings.append("Page number cleared for non-paginated structured document.")
            page_num = None

    return fact.model_copy(
        update={
            "page_number": page_num,
            "warnings": warnings,
            "ambiguity_status": ambiguity,
        }
    )


def extract_document_evidence(
    db: Session,
    *,
    document: Document,
    storage: StorageBackend,
    actor_id: uuid.UUID | None = None,
    provider: AIProvider | None = None,
) -> list[EvidenceItem]:
    """Parse a stored document, run extraction, verify grounding, and persist evidence + provenance."""
    document.extraction_status = "PROCESSING"
    document.extraction_error = None
    db.flush()

    try:
        raw_bytes = storage.read(document.storage_key)
        parsed = parse_document_content(raw_bytes, document.mime_type, document.safe_filename)
        if parsed.page_count is not None:
            document.page_count = parsed.page_count

        request = ExtractionRequest(
            document_name=document.original_filename,
            document_type=document.document_type,
            pages=parsed.pages,
            structured_records=parsed.structured_records,
        )

        active_provider = provider or resolve_ai_provider()
        try:
            response = active_provider.extract_evidence(request)
        except AIProviderError as exc:
            # Safe fallback to deterministic extractor if Gemini fails at runtime in auto mode
            if isinstance(active_provider, GeminiProvider) and get_settings().ai_provider_mode == "auto":
                logger.warning("Gemini extraction failed (%s); falling back to deterministic extractor", exc)
                active_provider = DeterministicFallbackProvider()
                response = active_provider.extract_evidence(request)
                response.document_warnings.append(f"Gemini unavailable ({exc}); used deterministic fallback.")
            else:
                raise

        created_items: list[EvidenceItem] = []
        for raw_fact in response.facts:
            fact = verify_grounding(raw_fact, parsed.pages, parsed.structured_records)
            norm = normalize_extracted_value(fact.extracted_value, fact.value_type, fact.currency)

            observed_dt: datetime | None = None
            if fact.value_type == "date" and isinstance(norm.canonical_value, str):
                try:
                    observed_dt = datetime.fromisoformat(norm.canonical_value).replace(tzinfo=timezone.utc)
                except ValueError:
                    pass

            item = EvidenceItem(
                organization_id=document.organization_id,
                case_id=document.case_id,
                document_id=document.id,
                field_name=fact.field_name,
                category=fact.category,
                evidence_class="EXTRACTED_CLAIM",
                value_raw=str(fact.extracted_value),
                value_type=fact.value_type,
                value_numeric=norm.numeric_value,
                value_json={"canonical": norm.canonical_value, "unit": norm.currency},
                currency=norm.currency,
                source_page=fact.page_number,
                supporting_snippet=fact.supporting_text_snippet,
                extraction_confidence=fact.extraction_confidence,
                extraction_method=f"{active_provider.provider_name}:{fact.extraction_method}",
                ambiguity_status=fact.ambiguity_status,
                warnings_json=fact.warnings,
                is_manual=False,
                verification_status="UNVERIFIED",
                observed_date=observed_dt,
            )
            db.add(item)
            db.flush()

            create_provenance_record(
                db,
                organization_id=document.organization_id,
                evidence_item=item,
                document=document,
                extraction_method=item.extraction_method,
                extractor_version=active_provider.extractor_version,
                transformation_note=f"Extracted via {response.model_name}",
            )
            created_items.append(item)

        document.extraction_status = "COMPLETED"
        document.metadata_json = {
            **document.metadata_json,
            "last_extractor_model": response.model_name,
            "last_extraction_warnings": response.document_warnings,
            "last_extraction_fact_count": len(created_items),
            "usage": response.usage,
        }

        append_audit_event(
            db,
            organization_id=document.organization_id,
            case_id=document.case_id,
            actor_id=actor_id,
            event_type="DOCUMENT_EXTRACTED",
            event_payload={
                "document_id": str(document.id),
                "model": response.model_name,
                "facts_extracted": len(created_items),
                "document_sha256": document.sha256_hash,
            },
        )
        db.commit()
        return created_items

    except Exception as exc:
        document.extraction_status = "FAILED"
        document.extraction_error = str(exc)[:500]
        db.commit()
        raise
