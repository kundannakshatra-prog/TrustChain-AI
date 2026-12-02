"""Google Gemini API provider using the official google-genai SDK."""

from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
import json
import logging
import time
from typing import Any

from pydantic import ValidationError

from backend.ai.prompts.loan_extraction import SYSTEM_INSTRUCTION, build_extraction_prompt
from backend.ai.provider import (
    AIProvider,
    AIProviderError,
    AITimeoutError,
    AIValidationError,
    ExtractionRequest,
    ExtractionResponseSchema,
)
from backend.config import Settings

logger = logging.getLogger(__name__)


class GeminiProvider(AIProvider):
    """Gemini-backed structured evidence extractor with retry, timeout, and validation."""

    provider_name = "gemini"
    extractor_version = "gemini-structured-v1"

    def __init__(self, settings: Settings, client: Any | None = None) -> None:
        if not settings.gemini_configured and client is None:
            raise AIProviderError("GEMINI_API_KEY is not configured")
        self.model = settings.gemini_model
        self.timeout_seconds = settings.gemini_timeout_seconds
        self.max_retries = settings.gemini_max_retries
        if client is not None:
            self._client = client
        else:
            from google import genai  # Lazy import keeps unit tests fast and isolated

            self._client = genai.Client(api_key=settings.gemini_api_key)

    def _call_once(self, prompt: str) -> Any:
        from google.genai import types

        config = types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=ExtractionResponseSchema,
        )
        return self._client.models.generate_content(
            model=self.model,
            contents=prompt,
            config=config,
        )

    def extract_evidence(self, request: ExtractionRequest) -> ExtractionResponseSchema:
        prompt = build_extraction_prompt(request)
        last_error: Exception | None = None

        for attempt in range(self.max_retries + 1):
            try:
                with ThreadPoolExecutor(max_workers=1) as pool:
                    future = pool.submit(self._call_once, prompt)
                    response = future.result(timeout=self.timeout_seconds)

                raw_text = getattr(response, "text", None)
                if not raw_text:
                    raise AIValidationError("Gemini returned an empty response body")

                parsed_json = json.loads(raw_text)
                result = ExtractionResponseSchema.model_validate(parsed_json)
                result.model_name = self.model

                usage_meta = getattr(response, "usage_metadata", None)
                if usage_meta is not None:
                    result.usage = {
                        "prompt_tokens": getattr(usage_meta, "prompt_token_count", None),
                        "candidates_tokens": getattr(usage_meta, "candidates_token_count", None),
                        "total_tokens": getattr(usage_meta, "total_token_count", None),
                    }
                    logger.info(
                        "Gemini extraction completed model=%s facts=%d total_tokens=%s",
                        self.model,
                        len(result.facts),
                        result.usage.get("total_tokens"),
                    )
                return result

            except FuturesTimeoutError as exc:
                last_error = AITimeoutError(
                    f"Gemini extraction timed out after {self.timeout_seconds}s"
                )
                logger.warning("Gemini timeout on attempt %d/%d", attempt + 1, self.max_retries + 1)
                if attempt < self.max_retries:
                    time.sleep(min(2**attempt, 4))
                    continue
                raise last_error from exc
            except (json.JSONDecodeError, ValidationError, AIValidationError) as exc:
                raise AIValidationError(f"Invalid structured output from Gemini: {exc}") from exc
            except Exception as exc:
                last_error = AIProviderError(f"Gemini API error: {type(exc).__name__}")
                logger.warning(
                    "Gemini call error on attempt %d/%d: %s",
                    attempt + 1,
                    self.max_retries + 1,
                    type(exc).__name__,
                )
                if attempt < self.max_retries:
                    time.sleep(min(2**attempt, 4))
                    continue
                raise last_error from exc

        raise last_error or AIProviderError("Gemini extraction failed")
