"""Deterministic evidence validation distinguishing invalid vs missing evidence."""

from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any

from backend.models.evidence import EvidenceItem


@dataclass
class EvidenceValidationReport:
    valid_evidence_ids: list[str] = field(default_factory=list)
    invalid_evidence: list[dict[str, Any]] = field(default_factory=list)
    ambiguous_evidence_ids: list[str] = field(default_factory=list)


def validate_case_evidence(items: list[EvidenceItem]) -> EvidenceValidationReport:
    """Validate evidence items for structural soundness, grounding, and value bounds."""
    report = EvidenceValidationReport()

    for item in items:
        issues: list[str] = []

        if item.value_type in {"currency", "number"}:
            if item.value_numeric is None:
                issues.append("Numeric/currency field could not be parsed as a valid Decimal")
            elif item.value_numeric < Decimal("0"):
                issues.append("Negative financial value is invalid for income/obligation fields")

        if not item.is_manual and item.document_id is None:
            issues.append("Non-manual evidence item is missing source document linkage")

        if item.ambiguity_status in {"AMBIGUOUS", "UNVERIFIED"}:
            report.ambiguous_evidence_ids.append(str(item.id))

        if issues:
            report.invalid_evidence.append(
                {
                    "evidence_id": str(item.id),
                    "field_name": item.field_name,
                    "issues": issues,
                }
            )
        else:
            report.valid_evidence_ids.append(str(item.id))

    return report
