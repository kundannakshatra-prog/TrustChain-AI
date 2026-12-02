"""Deterministic conflict detection engine with configurable field tolerances.

CRITICAL PRINCIPLE:
The conflict detector NEVER automatically picks one conflicting value as truth.
It records every conflict with references to all involved evidence IDs and awaits
human review (OPEN -> UNDER_REVIEW -> RESOLVED / DISMISSED).
"""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.evidence import Conflict, ConflictEvidence, EvidenceItem

DEFAULT_TOLERANCES: dict[str, Any] = {
    "monthly_income_relative_pct": Decimal("10.0"),  # >10% variance triggers material conflict
    "date_variance_days": 14,
    "stale_evidence_days": 90,
}

INCOME_FIELDS = {
    "declared_monthly_income",
    "bank_average_monthly_income",
    "employer_monthly_income",
}


def _relative_diff_pct(a: Decimal, b: Decimal) -> Decimal:
    baseline = max(abs(a), abs(b))
    if baseline == Decimal("0"):
        return Decimal("0")
    return ((abs(a - b) / baseline) * Decimal("100")).quantize(Decimal("0.01"))


def _existing_open_conflict_signatures(db: Session, case_id: uuid.UUID) -> set[tuple[str, str, tuple[str, ...]]]:
    conflicts = db.scalars(select(Conflict).where(Conflict.case_id == case_id)).all()
    sigs: set[tuple[str, str, tuple[str, ...]]] = set()
    for c in conflicts:
        ev_ids = tuple(sorted(str(link.evidence_id) for link in c.evidence_links))
        sigs.add((c.conflict_type, c.field_name, ev_ids))
    return sigs


def detect_case_conflicts(
    db: Session,
    *,
    organization_id: uuid.UUID,
    case_id: uuid.UUID,
    evidence_items: list[EvidenceItem],
    tolerances: dict[str, Any] | None = None,
) -> list[Conflict]:
    """Detect conflicts across evidence items for a case and persist any newly found ones."""
    cfg = {**DEFAULT_TOLERANCES, **(tolerances or {})}
    income_tol_pct = Decimal(str(cfg["monthly_income_relative_pct"]))
    stale_days = int(cfg["stale_evidence_days"])

    existing_sigs = _existing_open_conflict_signatures(db, case_id)
    newly_created: list[Conflict] = []

    def _record_conflict(
        *,
        conflict_type: str,
        field_name: str,
        severity: str,
        description: str,
        items: list[EvidenceItem],
        details: dict[str, Any],
        tolerance_applied: str,
    ) -> None:
        ev_ids = tuple(sorted(str(i.id) for i in items))
        sig = (conflict_type, field_name, ev_ids)
        if sig in existing_sigs:
            return
        existing_sigs.add(sig)

        conflict = Conflict(
            organization_id=organization_id,
            case_id=case_id,
            conflict_type=conflict_type,
            field_name=field_name,
            severity=severity,
            status="OPEN",
            description=description,
            details_json=details,
            tolerance_applied=tolerance_applied,
        )
        db.add(conflict)
        db.flush()
        for item in items:
            db.add(
                ConflictEvidence(
                    conflict_id=conflict.id,
                    evidence_id=item.id,
                    role=item.field_name,
                )
            )
        db.flush()
        newly_created.append(conflict)

    # 1. Cross-source income discrepancy detection (declared vs bank vs employer)
    income_items = [
        i for i in evidence_items if i.field_name in INCOME_FIELDS and i.value_numeric is not None
    ]
    if len(income_items) >= 2:
        values = [i.value_numeric for i in income_items if i.value_numeric is not None]
        min_val = min(values)
        max_val = max(values)
        spread_pct = _relative_diff_pct(max_val, min_val)
        if spread_pct > income_tol_pct:
            severity = "CRITICAL" if spread_pct >= Decimal("25.0") else "HIGH"
            breakdown = [
                {
                    "evidence_id": str(i.id),
                    "field_name": i.field_name,
                    "value": str(i.value_numeric),
                    "currency": i.currency or "INR",
                    "source_page": i.source_page,
                }
                for i in income_items
            ]
            _record_conflict(
                conflict_type="NUMERICAL_DISCREPANCY",
                field_name="monthly_income",
                severity=severity,
                description=(
                    f"Material monthly income discrepancy detected across {len(income_items)} sources: "
                    f"values range from {min_val} to {max_val} ({spread_pct}% variance, tolerance {income_tol_pct}%)."
                ),
                items=income_items,
                details={
                    "min_value": str(min_val),
                    "max_value": str(max_val),
                    "variance_pct": str(spread_pct),
                    "sources": breakdown,
                },
                tolerance_applied=f"monthly_income_relative_pct <= {income_tol_pct}%",
            )

    # 2. Same-field numerical discrepancies (e.g., two different obligation figures)
    by_field: dict[str, list[EvidenceItem]] = {}
    for item in evidence_items:
        by_field.setdefault(item.field_name, []).append(item)

    for fname, group in by_field.items():
        if fname in INCOME_FIELDS or len(group) < 2:
            continue
        numeric_group = [i for i in group if i.value_numeric is not None]
        if len(numeric_group) >= 2:
            vals = [i.value_numeric for i in numeric_group if i.value_numeric is not None]
            diff_pct = _relative_diff_pct(max(vals), min(vals))
            if diff_pct > Decimal("5.0"):
                _record_conflict(
                    conflict_type="NUMERICAL_DISCREPANCY",
                    field_name=fname,
                    severity="HIGH",
                    description=f"Conflicting numeric values for {fname}: {min(vals)} vs {max(vals)} ({diff_pct}%).",
                    items=numeric_group,
                    details={"values": [str(v) for v in vals], "variance_pct": str(diff_pct)},
                    tolerance_applied="numeric_field_relative_pct <= 5.0%",
                )

    # 3. Identity consistency check (applicant_name / bank_account_holder)
    identity_names = [
        i for i in evidence_items if i.field_name in {"applicant_name", "bank_account_holder"}
    ]
    normalized_names = {i.value_raw.strip().lower() for i in identity_names if i.value_raw.strip()}
    if len(normalized_names) > 1:
        _record_conflict(
            conflict_type="IDENTITY_MISMATCH",
            field_name="applicant_name",
            severity="CRITICAL",
            description=f"Inconsistent applicant identity names across documents: {sorted(normalized_names)}.",
            items=identity_names,
            details={"observed_names": sorted(normalized_names)},
            tolerance_applied="exact_case_insensitive_match",
        )

    # 4. Conflicting employment claims (e.g., employer_name or employment_status)
    for emp_field in ("employer_name", "employment_status"):
        emp_items = by_field.get(emp_field, [])
        distinct_emp = {i.value_raw.strip().lower() for i in emp_items if i.value_raw.strip()}
        if len(distinct_emp) > 1:
            _record_conflict(
                conflict_type="EMPLOYMENT_CONFLICT",
                field_name=emp_field,
                severity="HIGH",
                description=f"Conflicting {emp_field} claims observed: {sorted(distinct_emp)}.",
                items=emp_items,
                details={"observed_values": sorted(distinct_emp)},
                tolerance_applied="exact_case_insensitive_match",
            )

    # 5. Conflicting dates for same date field
    for fname, group in by_field.items():
        dated = [i for i in group if i.observed_date is not None]
        if len(dated) >= 2:
            dates = sorted(
                (i.observed_date if i.observed_date.tzinfo else i.observed_date.replace(tzinfo=timezone.utc))
                for i in dated
                if i.observed_date is not None
            )
            delta_days = (dates[-1] - dates[0]).days
            if delta_days > int(cfg["date_variance_days"]):
                _record_conflict(
                    conflict_type="DATE_CONFLICT",
                    field_name=fname,
                    severity="MEDIUM",
                    description=f"Conflicting dates for {fname} spanning {delta_days} days.",
                    items=dated,
                    details={"delta_days": delta_days},
                    tolerance_applied=f"date_variance_days <= {cfg['date_variance_days']}",
                )

    # 6. Stale evidence detection
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=stale_days)
    for item in evidence_items:
        if item.observed_date is not None:
            obs = item.observed_date if item.observed_date.tzinfo else item.observed_date.replace(tzinfo=timezone.utc)
            if obs < cutoff:
                age_days = (now - obs).days
                _record_conflict(
                    conflict_type="STALE_EVIDENCE",
                    field_name=item.field_name,
                    severity="MEDIUM",
                    description=(
                        f"Evidence for {item.field_name} is {age_days} days old (threshold: {stale_days} days)."
                    ),
                    items=[item],
                    details={"observed_date": obs.isoformat(), "age_days": age_days},
                    tolerance_applied=f"stale_evidence_days <= {stale_days}",
                )

    db.flush()
    return newly_created
