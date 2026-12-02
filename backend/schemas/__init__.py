"""Pydantic v2 API request and response schemas."""

from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Auth ---
class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class UserResponse(ORMModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    email: EmailStr
    full_name: str
    role: str
    organization_name: str | None = None


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


# --- Pagination ---
class PaginatedResponse(BaseModel):
    items: list[Any]
    total: int
    page: int
    page_size: int


# --- Cases ---
class CaseCreateRequest(BaseModel):
    reference_code: str = Field(..., min_length=2, max_length=64)
    applicant_name: str = Field(..., min_length=2, max_length=200)
    loan_purpose: str = Field(default="Personal Loan", max_length=200)
    requested_amount: Decimal = Field(..., gt=0)
    currency: str = Field(default="INR", max_length=10)
    notes: str | None = None


class CaseUpdateRequest(BaseModel):
    applicant_name: str | None = Field(default=None, min_length=2, max_length=200)
    loan_purpose: str | None = Field(default=None, max_length=200)
    requested_amount: Decimal | None = Field(default=None, gt=0)
    status: str | None = Field(default=None, max_length=50)
    notes: str | None = None


class CaseResponse(ORMModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    reference_code: str
    applicant_name: str
    loan_purpose: str
    requested_amount: Decimal
    currency: str
    status: str
    notes: str | None
    is_demo: bool
    created_at: datetime
    updated_at: datetime


# --- Documents ---
class DocumentResponse(ORMModel):
    id: uuid.UUID
    case_id: uuid.UUID
    original_filename: str
    safe_filename: str
    document_type: str
    mime_type: str
    file_size_bytes: int
    sha256_hash: str
    page_count: int | None
    upload_status: str
    extraction_status: str
    extraction_error: str | None
    metadata_json: dict[str, Any]
    created_at: datetime


# --- Evidence & Provenance ---
class ManualEvidenceRequest(BaseModel):
    field_name: str = Field(..., min_length=1, max_length=128)
    category: str = Field(default="general", max_length=64)
    value_raw: str = Field(..., min_length=1, max_length=1000)
    value_type: Literal["string", "number", "currency", "date", "boolean"] = "string"
    currency: str | None = Field(default=None, max_length=10)
    evidence_class: Literal["FACT", "VERIFIED_FACT", "ASSUMPTION", "HUMAN_JUDGMENT"] = "HUMAN_JUDGMENT"
    notes: str | None = None


class EvidenceVerifyRequest(BaseModel):
    verification_status: Literal["VERIFIED", "REJECTED", "NEEDS_CLARIFICATION"]
    notes: str | None = None


class EvidenceResponse(ORMModel):
    id: uuid.UUID
    case_id: uuid.UUID
    document_id: uuid.UUID | None
    field_name: str
    category: str
    evidence_class: str
    value_raw: str
    value_type: str
    value_numeric: Decimal | None
    currency: str | None
    source_page: int | None
    supporting_snippet: str | None
    extraction_confidence: float
    extraction_method: str
    ambiguity_status: str
    warnings_json: list[str]
    is_manual: bool
    verification_status: str
    verification_notes: str | None
    created_at: datetime


class ProvenanceResponse(ORMModel):
    id: uuid.UUID
    evidence_id: uuid.UUID
    document_id: uuid.UUID | None
    original_document_hash: str | None
    source_page: int | None
    source_text_reference: str | None
    extraction_method: str
    extractor_version: str
    extracted_at: datetime
    manual_verification_status: str
    transformation_history: list[dict[str, Any]]
    integrity_hash: str
    integrity_verification: dict[str, Any] | None = None


# --- Conflicts & Missing Requirements ---
class ConflictResolveRequest(BaseModel):
    status: Literal["UNDER_REVIEW", "RESOLVED", "DISMISSED"]
    rationale: str = Field(..., min_length=3, max_length=2000)


class ConflictResponse(ORMModel):
    id: uuid.UUID
    case_id: uuid.UUID
    conflict_type: str
    field_name: str
    severity: str
    status: str
    description: str
    details_json: dict[str, Any]
    tolerance_applied: str | None
    evidence_ids: list[uuid.UUID] = Field(default_factory=list)
    reviewer_id: uuid.UUID | None = None
    reviewed_at: datetime | None = None
    resolution_rationale: str | None = None
    created_at: datetime


class MissingRequirementResponse(ORMModel):
    id: uuid.UUID
    case_id: uuid.UUID
    policy_version_id: uuid.UUID | None
    requirement_key: str
    category: str
    reason_code: str
    severity: str
    status: str
    description: str
    created_at: datetime


# --- Policies ---
class PolicyCreateRequest(BaseModel):
    policy_key: str = Field(..., min_length=2, max_length=100)
    name: str = Field(..., min_length=2, max_length=200)
    description: str | None = None
    rules_json: dict[str, Any]
    is_default: bool = False


class PolicyResponse(ORMModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    policy_key: str
    name: str
    description: str | None
    version_number: int
    status: str
    schema_version: str
    rules_json: dict[str, Any]
    content_hash: str
    is_default: bool
    published_at: datetime | None
    created_at: datetime


# --- Decisions & Traces ---
class DecisionExecuteRequest(BaseModel):
    policy_version_id: uuid.UUID | None = None


class DecisionResponse(ORMModel):
    id: uuid.UUID
    case_id: uuid.UUID
    policy_version_id: uuid.UUID
    decision_state: str
    reason_codes: list[str]
    policy_checks_json: list[dict[str, Any]]
    uncertainty_json: dict[str, Any]
    summary: str
    human_review_status: str
    is_demo: bool
    created_at: datetime


class DecisionTraceResponse(ORMModel):
    id: uuid.UUID
    decision_run_id: uuid.UUID
    schema_version: str
    trace_payload: dict[str, Any]
    trace_hash: str
    created_at: datetime


# --- Outcomes & Attribution ---
class OutcomeCreateRequest(BaseModel):
    actual_outcome: str = Field(..., min_length=2, max_length=64)
    verification_source: str = Field(..., min_length=2, max_length=200)
    verification_timestamp: datetime | None = None
    notes: str | None = None
    is_simulated: bool = False
    error_attribution_category: str | None = None
    error_attribution_description: str | None = None


class ErrorAttributionResponse(ORMModel):
    id: uuid.UUID
    outcome_id: uuid.UUID
    category: str
    description: str
    related_evidence_id: uuid.UUID | None
    related_conflict_id: uuid.UUID | None
    created_at: datetime


class OutcomeResponse(ORMModel):
    id: uuid.UUID
    decision_run_id: uuid.UUID
    actual_outcome: str
    predicted_outcome: str
    discrepancy_detected: bool
    verification_source: str
    verification_timestamp: datetime
    notes: str | None
    is_simulated: bool
    attributions: list[ErrorAttributionResponse] = Field(default_factory=list)
    created_at: datetime
