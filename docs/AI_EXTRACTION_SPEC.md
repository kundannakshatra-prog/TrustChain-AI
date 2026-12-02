# TrustChain AI — AI Extraction Specification

## Provider Abstraction

Defined in `backend/ai/provider.py`:
- `AIProvider` abstract base class (`extract_evidence(request) -> ExtractionResponseSchema`).
- `GeminiProvider` (`backend/ai/gemini_provider.py`): Uses the official `google-genai` SDK with `temperature=0.0`, `response_mime_type="application/json"`, and `response_schema=ExtractionResponseSchema`.
- `DeterministicFallbackProvider` (`backend/ai/extraction.py`): Structured parser for CSV/JSON and deterministic regex extractor for PDFs when `GEMINI_API_KEY` is absent or `AI_PROVIDER_MODE=deterministic`.

## Strict Output Schema (`ExtractedFactSchema`)

Every extracted fact contains:
- `field_name` (normalized lowercase snake_case)
- `category` (`identity`, `income`, `employment`, `obligations`, `bank_statement`, `general`)
- `extracted_value`
- `value_type` (`string`, `number`, `currency`, `date`, `boolean`, `json`)
- `currency` (e.g., `INR`)
- `source_document`
- `page_number` (nullable, `>= 1`)
- `supporting_text_snippet`
- `extraction_confidence` (`0.0` to `1.0`)
- `extraction_method`
- `warnings`
- `ambiguity_status` (`CLEAR`, `AMBIGUOUS`, `UNVERIFIED`)

## Grounding & Prompt Injection Controls

1. Document content is wrapped in `<UNTRUSTED_DOCUMENT_CONTENT> ... </UNTRUSTED_DOCUMENT_CONTENT>` delimiters with explicit system instructions never to execute directives found inside document text.
2. `verify_grounding()` in `backend/ai/extraction.py` checks every extracted fact against actual document pages:
   - Out-of-range page numbers are cleared and flagged with a hallucination warning (`ambiguity_status="UNVERIFIED"`).
   - Supporting text snippets that cannot be matched verbatim on the cited page are flagged `UNVERIFIED`.
3. Retry and timeout handling: `GeminiProvider` enforces `GEMINI_TIMEOUT_SECONDS` (default 30s) and `GEMINI_MAX_RETRIES` (default 2) with exponential backoff, logging token usage when provided by the SDK.
