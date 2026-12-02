"""Deterministic value normalization using Decimal for financial quantities."""

from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
import re
from typing import Any


@dataclass(frozen=True)
class NormalizedValue:
    canonical_value: Any
    numeric_value: Decimal | None
    currency: str | None


_CURRENCY_CLEAN_RE = re.compile(r"[^0-9.\-]")


def normalize_extracted_value(
    raw_value: Any,
    value_type: str,
    currency: str | None = None,
) -> NormalizedValue:
    """Normalize extracted values deterministically without floating-point drift."""
    if value_type in {"currency", "number"}:
        cleaned = _CURRENCY_CLEAN_RE.sub("", str(raw_value))
        try:
            dec = Decimal(cleaned).quantize(Decimal("0.01"))
            return NormalizedValue(
                canonical_value=str(dec),
                numeric_value=dec,
                currency=(currency or ("INR" if value_type == "currency" else None)),
            )
        except InvalidOperation:
            return NormalizedValue(canonical_value=str(raw_value).strip(), numeric_value=None, currency=currency)

    if value_type == "boolean":
        if isinstance(raw_value, bool):
            return NormalizedValue(canonical_value=raw_value, numeric_value=None, currency=None)
        lowered = str(raw_value).strip().lower()
        truthy = lowered in {"true", "yes", "1", "verified", "confirmed", "complete"}
        return NormalizedValue(canonical_value=truthy, numeric_value=None, currency=None)

    return NormalizedValue(
        canonical_value=str(raw_value).strip(),
        numeric_value=None,
        currency=currency,
    )
