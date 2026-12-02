import type {
  AnalyticsOverview,
  AuditEventsResponse,
  CalibrationReport,
  CaseItem,
  ConflictItem,
  DecisionItem,
  DecisionTraceItem,
  DocumentItem,
  ErrorAttributionSummary,
  EvidenceGraphData,
  EvidenceItem,
  LoginResponse,
  MissingRequirementItem,
  OutcomeItem,
  PaginatedResponse,
  PolicyItem,
  ProvenanceItem,
  UserProfile,
} from "@/types/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
const TOKEN_KEY = "tc_auth_token";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code = `HTTP_${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
        code = errBody.error.code || code;
      } else if (typeof errBody?.detail === "string") {
        message = errBody.detail;
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(message, res.status, code);
  }

  return (await res.json()) as T;
}

export const api = {
  // System & Demo
  health: () => request<{ status: string; service: string; version: string }>("/health"),
  ready: () =>
    request<{ status: string; database: string; gemini_configured: boolean; ai_provider_mode: string }>("/ready"),
  getDemoScenario: () => request<Record<string, unknown>>("/demo/scenario"),
  resetDemoScenario: () => request<Record<string, unknown>>("/demo/reset", { method: "POST" }),

  // Auth
  login: async (email: string, password: string): Promise<LoginResponse> => {
    const data = await request<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.access_token);
    return data;
  },
  me: () => request<UserProfile>("/auth/me"),
  logout: async () => {
    try {
      await request("/auth/logout", { method: "POST" });
    } finally {
      setStoredToken(null);
    }
  },

  // Cases
  listCases: (params?: { search?: string; status?: string; page?: number; page_size?: number }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set("search", params.search);
    if (params?.status) q.set("status", params.status);
    if (params?.page) q.set("page", String(params.page));
    if (params?.page_size) q.set("page_size", String(params.page_size));
    const qs = q.toString();
    return request<PaginatedResponse<CaseItem>>(`/cases${qs ? `?${qs}` : ""}`);
  },
  createCase: (payload: {
    reference_code: string;
    applicant_name: string;
    loan_purpose: string;
    requested_amount: number;
    currency: string;
    notes?: string;
  }) => request<CaseItem>("/cases", { method: "POST", body: JSON.stringify(payload) }),
  getCase: (caseId: string) => request<CaseItem>(`/cases/${caseId}`),
  updateCase: (caseId: string, payload: Partial<CaseItem>) =>
    request<CaseItem>(`/cases/${caseId}`, { method: "PATCH", body: JSON.stringify(payload) }),

  // Documents
  listDocuments: (caseId: string) => request<DocumentItem[]>(`/cases/${caseId}/documents`),
  uploadDocument: (caseId: string, file: File, documentType: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("document_type", documentType);
    return request<DocumentItem>(`/cases/${caseId}/documents`, {
      method: "POST",
      body: form,
    });
  },
  extractDocument: (documentId: string) =>
    request<EvidenceItem[]>(`/documents/${documentId}/extract`, { method: "POST" }),

  // Evidence & Provenance
  listEvidence: (caseId: string) => request<EvidenceItem[]>(`/cases/${caseId}/evidence`),
  addManualEvidence: (
    caseId: string,
    payload: {
      field_name: string;
      category: string;
      value_raw: string;
      value_type: string;
      currency?: string;
      evidence_class: string;
      notes?: string;
    }
  ) => request<EvidenceItem>(`/cases/${caseId}/evidence/manual`, { method: "POST", body: JSON.stringify(payload) }),
  getProvenance: (evidenceId: string) => request<ProvenanceItem>(`/evidence/${evidenceId}/provenance`),
  verifyEvidence: (evidenceId: string, verification_status: string, notes?: string) =>
    request<EvidenceItem>(`/evidence/${evidenceId}/verify`, {
      method: "POST",
      body: JSON.stringify({ verification_status, notes }),
    }),

  // Analysis & Conflicts
  analyzeCase: (caseId: string) => request<Record<string, unknown>>(`/cases/${caseId}/analyze`, { method: "POST" }),
  listConflicts: (caseId: string) => request<ConflictItem[]>(`/cases/${caseId}/conflicts`),
  resolveConflict: (conflictId: string, status: string, rationale: string) =>
    request<ConflictItem>(`/conflicts/${conflictId}`, {
      method: "PATCH",
      body: JSON.stringify({ status, rationale }),
    }),
  listMissingRequirements: (caseId: string) =>
    request<MissingRequirementItem[]>(`/cases/${caseId}/missing-requirements`),
  getEvidenceGraph: (caseId: string) => request<EvidenceGraphData>(`/cases/${caseId}/evidence-graph`),

  // Policies
  listPolicies: () => request<PolicyItem[]>("/policies"),
  createPolicy: (payload: {
    policy_key: string;
    name: string;
    description?: string;
    rules_json: Record<string, unknown>;
    is_default?: boolean;
  }) => request<PolicyItem>("/policies", { method: "POST", body: JSON.stringify(payload) }),
  publishPolicy: (policyId: string) => request<PolicyItem>(`/policies/${policyId}/publish`, { method: "POST" }),

  // Decisions & Traces
  executeDecision: (caseId: string, policyVersionId?: string) =>
    request<DecisionItem>(`/cases/${caseId}/decisions`, {
      method: "POST",
      body: JSON.stringify({ policy_version_id: policyVersionId || null }),
    }),
  listCaseDecisions: (caseId: string) => request<DecisionItem[]>(`/cases/${caseId}/decisions`),
  getDecision: (decisionId: string) => request<DecisionItem>(`/decisions/${decisionId}`),
  getDecisionTrace: (decisionId: string) => request<DecisionTraceItem>(`/decisions/${decisionId}/trace`),
  verifyDecisionIntegrity: (decisionId: string) =>
    request<Record<string, unknown>>(`/decisions/${decisionId}/integrity`),

  // Audit
  listAuditEvents: (caseId?: string) =>
    request<AuditEventsResponse>(`/audit/events${caseId ? `?case_id=${caseId}` : ""}`),
  verifyAuditChain: () => request<AuditEventsResponse["chain_verification"]>("/audit/verify"),

  // Outcomes
  createOutcome: (
    decisionId: string,
    payload: {
      actual_outcome: string;
      verification_source: string;
      notes?: string;
      is_simulated?: boolean;
      error_attribution_category?: string;
      error_attribution_description?: string;
    }
  ) => request<OutcomeItem>(`/decisions/${decisionId}/outcomes`, { method: "POST", body: JSON.stringify(payload) }),
  listDecisionOutcomes: (decisionId: string) => request<OutcomeItem[]>(`/decisions/${decisionId}/outcomes`),
  listOutcomes: () => request<OutcomeItem[]>("/outcomes"),

  // Analytics
  analyticsOverview: () => request<AnalyticsOverview>("/analytics/overview"),
  analyticsCalibration: () => request<CalibrationReport>("/analytics/calibration"),
  analyticsErrorAttribution: () => request<ErrorAttributionSummary>("/analytics/error-attribution"),
};
