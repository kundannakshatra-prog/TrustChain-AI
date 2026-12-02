export interface UserProfile {
  id: string;
  organization_id: string;
  email: string;
  full_name: string;
  role: string;
  organization_name?: string | null;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserProfile;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface CaseItem {
  id: string;
  organization_id: string;
  reference_code: string;
  applicant_name: string;
  loan_purpose: string;
  requested_amount: string | number;
  currency: string;
  status: string;
  notes?: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface DocumentItem {
  id: string;
  case_id: string;
  original_filename: string;
  safe_filename: string;
  document_type: string;
  mime_type: string;
  file_size_bytes: number;
  sha256_hash: string;
  page_count?: number | null;
  upload_status: string;
  extraction_status: string;
  extraction_error?: string | null;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface EvidenceItem {
  id: string;
  case_id: string;
  document_id?: string | null;
  field_name: string;
  category: string;
  evidence_class: string;
  value_raw: string;
  value_type: string;
  value_numeric?: string | null;
  currency?: string | null;
  source_page?: number | null;
  supporting_snippet?: string | null;
  extraction_confidence: number;
  extraction_method: string;
  ambiguity_status: string;
  warnings_json: string[];
  is_manual: boolean;
  verification_status: string;
  verification_notes?: string | null;
  created_at: string;
}

export interface ProvenanceItem {
  id: string;
  evidence_id: string;
  document_id?: string | null;
  original_document_hash?: string | null;
  source_page?: number | null;
  source_text_reference?: string | null;
  extraction_method: string;
  extractor_version: string;
  extracted_at: string;
  manual_verification_status: string;
  transformation_history: Array<Record<string, unknown>>;
  integrity_hash: string;
  integrity_verification?: {
    provenance_hash_valid: boolean;
    document_hash_consistent: boolean;
    valid: boolean;
    disclosure: string;
  } | null;
}

export interface ConflictItem {
  id: string;
  case_id: string;
  conflict_type: string;
  field_name: string;
  severity: string;
  status: string;
  description: string;
  details_json: Record<string, unknown>;
  tolerance_applied?: string | null;
  evidence_ids: string[];
  reviewer_id?: string | null;
  reviewed_at?: string | null;
  resolution_rationale?: string | null;
  created_at: string;
}

export interface MissingRequirementItem {
  id: string;
  case_id: string;
  policy_version_id?: string | null;
  requirement_key: string;
  category: string;
  reason_code: string;
  severity: string;
  status: string;
  description: string;
  created_at: string;
}

export interface PolicyCheck {
  check_id: string;
  label: string;
  status: string;
  reason_code?: string | null;
  evidence_ids: string[];
  details: string;
}

export interface UncertaintyIndicators {
  extraction_confidence: {
    mean: number | null;
    min: number | null;
    evidence_count: number;
    ambiguous_count: number;
  };
  evidence_completeness: {
    ratio: number;
    missing_or_incomplete_count: number;
  };
  source_reliability: {
    verified_ratio: number;
    verified_count: number;
    manual_entry_count: number;
    total_evidence: number;
  };
  conflict_severity: {
    open_conflict_count: number;
    highest_severity: string;
  };
  outcome_calibration: {
    sample_size: number;
    minimum_required_samples: number;
    status: string;
    statistical_probability_available: boolean;
  };
  methodology_note: string;
}

export interface DecisionItem {
  id: string;
  case_id: string;
  policy_version_id: string;
  decision_state: string;
  reason_codes: string[];
  policy_checks_json: PolicyCheck[];
  uncertainty_json: UncertaintyIndicators;
  summary: string;
  human_review_status: string;
  is_demo: boolean;
  created_at: string;
}

export interface DecisionTraceItem {
  id: string;
  decision_run_id: string;
  schema_version: string;
  trace_payload: Record<string, unknown>;
  trace_hash: string;
  created_at: string;
}

export interface PolicyItem {
  id: string;
  organization_id: string;
  policy_key: string;
  name: string;
  description?: string | null;
  version_number: number;
  status: string;
  schema_version: string;
  rules_json: Record<string, unknown>;
  content_hash: string;
  is_default: boolean;
  published_at?: string | null;
  created_at: string;
}

export interface OutcomeItem {
  id: string;
  decision_run_id: string;
  actual_outcome: string;
  predicted_outcome: string;
  discrepancy_detected: boolean;
  verification_source: string;
  verification_timestamp: string;
  notes?: string | null;
  is_simulated: boolean;
  attributions: Array<{
    id: string;
    outcome_id: string;
    category: string;
    description: string;
    created_at: string;
  }>;
  created_at: string;
}

export interface EvidenceGraphData {
  nodes: Array<{
    id: string;
    type: string;
    position: { x: number; y: number };
    data: {
      record_id: string;
      label: string;
      subtitle: string;
      status: string;
      metadata: Record<string, unknown>;
    };
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    label: string;
  }>;
  stats: {
    node_count: number;
    edge_count: number;
    is_dag: boolean;
  };
}

export interface AnalyticsOverview {
  metrics: {
    total_cases: number;
    cases_requiring_review: number;
    open_conflicts: number;
    missing_requirements: number;
    total_documents: number;
    total_evidence_items: number;
    published_policies: number;
  };
  recent_decisions: Array<{
    id: string;
    case_id: string;
    decision_state: string;
    reason_codes: string[];
    human_review_status: string;
    is_demo: boolean;
    created_at: string;
  }>;
  recent_activity: Array<{
    id: string;
    sequence_number: number;
    event_type: string;
    case_id?: string | null;
    timestamp: string;
  }>;
  system_status: {
    audit_chain_valid: boolean;
    audit_events_verified: number;
    gemini_configured: boolean;
    ai_provider_mode: string;
    gemini_model: string;
  };
}

export interface CalibrationReport {
  sample_size: number;
  simulated_sample_count: number;
  minimum_required_samples: number;
  preliminary_threshold_samples: number;
  calibration_status: string;
  statistically_supported: boolean;
  discrepancy_count: number;
  agreement_rate: number | null;
  brier_score: number | null;
  expected_calibration_error: number | null;
  reliability_bins: Array<{
    bin: string;
    count: number;
    mean_predicted: number;
    observed_rate: number;
  }>;
  predicted_vs_observed: Array<{
    outcome_id: string;
    decision_id: string;
    predicted_state: string;
    actual_outcome: string;
    discrepancy_detected: boolean;
    is_simulated: boolean;
    verification_timestamp: string;
  }>;
  limitation_notice: string;
}

export interface ErrorAttributionSummary {
  total_attributions: number;
  by_category: Array<{
    category: string;
    count: number;
    share: number;
  }>;
}

export interface AuditEventsResponse {
  chain_verification: {
    valid: boolean;
    checked_events: number;
    broken_at_sequence: number | null;
    failure_reason: string | null;
    latest_hash?: string;
    limitation_note: string;
  };
  events: Array<{
    id: string;
    sequence_number: number;
    case_id?: string | null;
    actor_id?: string | null;
    event_type: string;
    event_payload: Record<string, unknown>;
    timestamp: string;
    previous_event_hash: string;
    current_event_hash: string;
  }>;
}
