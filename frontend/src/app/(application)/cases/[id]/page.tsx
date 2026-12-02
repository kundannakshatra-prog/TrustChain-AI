"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  GitBranch,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";
import { EvidenceConfidenceDitherChart } from "@/components/charts/DitherTelemetryCharts";
import { EvidenceGraphCanvas } from "@/components/graphs/EvidenceGraphCanvas";
import { api } from "@/lib/api";
import type {
  CaseItem,
  ConflictItem,
  DecisionItem,
  DocumentItem,
  EvidenceGraphData,
  EvidenceItem,
  MissingRequirementItem,
  ProvenanceItem,
} from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency, formatDateTime, shortHash, statusBadgeVariant } from "@/lib/utils";

type Tab = "evidence" | "documents" | "conflicts" | "graph" | "decisions";

export default function CaseWorkspacePage() {
  const params = useParams<{ id: string }>();
  const caseId = params.id;

  const [tab, setTab] = useState<Tab>("evidence");
  const [caseItem, setCaseItem] = useState<CaseItem | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);
  const [missing, setMissing] = useState<MissingRequirementItem[]>([]);
  const [decisions, setDecisions] = useState<DecisionItem[]>([]);
  const [graph, setGraph] = useState<EvidenceGraphData | null>(null);
  const [provenance, setProvenance] = useState<ProvenanceItem | null>(null);

  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [docType, setDocType] = useState("bank_statement");

  const [manualField, setManualField] = useState("monthly_existing_obligations");
  const [manualCategory, setManualCategory] = useState("obligations");
  const [manualValue, setManualValue] = useState("");
  const [manualType, setManualType] = useState("currency");

  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [rationale, setRationale] = useState("");

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [c, docs, ev, conf, miss, decs, gr] = await Promise.all([
        api.getCase(caseId),
        api.listDocuments(caseId),
        api.listEvidence(caseId),
        api.listConflicts(caseId),
        api.listMissingRequirements(caseId),
        api.listCaseDecisions(caseId),
        api.getEvidenceGraph(caseId),
      ]);
      setCaseItem(c);
      setDocuments(docs);
      setEvidence(ev);
      setConflicts(conf);
      setMissing(miss);
      setDecisions(decs);
      setGraph(gr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load case workspace");
    }
  }, [caseId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) return;
    setBusy("upload");
    setError(null);
    setMessage(null);
    try {
      const doc = await api.uploadDocument(caseId, uploadFile, docType);
      setMessage(`Uploaded ${doc.original_filename} (SHA-256: ${shortHash(doc.sha256_hash)}).`);
      setUploadFile(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleExtract(docId: string) {
    setBusy(`extract-${docId}`);
    setError(null);
    setMessage(null);
    try {
      const extracted = await api.extractDocument(docId);
      setMessage(`Extracted ${extracted.length} grounded evidence item(s) with provenance.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleManualEvidence(e: React.FormEvent) {
    e.preventDefault();
    if (!manualValue.trim()) return;
    setBusy("manual");
    setError(null);
    try {
      await api.addManualEvidence(caseId, {
        field_name: manualField,
        category: manualCategory,
        value_raw: manualValue,
        value_type: manualType,
        currency: manualType === "currency" ? "INR" : undefined,
        evidence_class: "HUMAN_JUDGMENT",
      });
      setManualValue("");
      setMessage("Manual evidence recorded and flagged with manual provenance.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Manual evidence failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleVerifyEvidence(evId: string) {
    setBusy(`verify-${evId}`);
    try {
      await api.verifyEvidence(evId, "VERIFIED", "Verified by analyst against source document");
      setMessage("Evidence item marked VERIFIED.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleInspectProvenance(evId: string) {
    setError(null);
    try {
      const prov = await api.getProvenance(evId);
      setProvenance(prov);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load provenance");
    }
  }

  async function handleAnalyze() {
    setBusy("analyze");
    setError(null);
    setMessage(null);
    try {
      await api.analyzeCase(caseId);
      setMessage("Conflict detection and policy completeness analysis completed.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleExecuteDecision() {
    setBusy("decision");
    setError(null);
    setMessage(null);
    try {
      const dec = await api.executeDecision(caseId);
      setMessage(`Decision executed: ${dec.decision_state} (${dec.reason_codes.join(", ")}).`);
      setTab("decisions");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision execution failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleResolveConflict(conflictId: string, newStatus: string) {
    if (rationale.trim().length < 3) {
      setError("Provide a human resolution rationale (minimum 3 characters).");
      return;
    }
    setBusy(`conflict-${conflictId}`);
    try {
      await api.resolveConflict(conflictId, newStatus, rationale);
      setResolvingId(null);
      setRationale("");
      setMessage(`Conflict updated to ${newStatus} with recorded reviewer rationale.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Conflict update failed");
    } finally {
      setBusy(null);
    }
  }

  if (!caseItem) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">
        {error ? <span className="text-red-300">{error}</span> : "Loading case workspace…"}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-slate-400">{caseItem.reference_code}</span>
            <Badge variant={statusBadgeVariant(caseItem.status)}>{caseItem.status}</Badge>
            {caseItem.is_demo && <Badge variant="slate">SYNTHETIC DEMO</Badge>}
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
            {caseItem.applicant_name}
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            {caseItem.loan_purpose} · Requested{" "}
            {formatCurrency(caseItem.requested_amount, caseItem.currency)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleAnalyze} disabled={busy === "analyze"}>
            <RefreshCw className={`h-4 w-4 ${busy === "analyze" ? "animate-spin" : ""}`} />
            Run Analysis
          </Button>
          <Button variant="primary" onClick={handleExecuteDecision} disabled={busy === "decision"}>
            <Play className="h-4 w-4" />
            {busy === "decision" ? "Evaluating…" : "Execute Policy Decision"}
          </Button>
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-400/35 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Documents</p>
            <p className="mt-1 font-display text-xl font-semibold text-[#F4F4F0]">{documents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Evidence Facts</p>
            <p className="mt-1 font-display text-xl font-semibold text-sky-300">{evidence.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Conflicts</p>
            <p className="mt-1 font-display text-xl font-semibold text-red-300">{conflicts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Missing Requirements</p>
            <p className="mt-1 font-display text-xl font-semibold text-amber-300">{missing.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Decision Runs</p>
            <p className="mt-1 font-display text-xl font-semibold text-violet-300">{decisions.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-white/[0.08]">
        {(
          [
            ["evidence", `Evidence & Provenance (${evidence.length})`],
            ["documents", `Documents (${documents.length})`],
            ["conflicts", `Conflicts & Missing (${conflicts.length + missing.length})`],
            ["graph", "Evidence Graph"],
            ["decisions", `Decisions (${decisions.length})`],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === key
                ? "border-violet-400 text-violet-200"
                : "border-transparent text-slate-400 hover:text-[#F4F4F0]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: Evidence */}
      {tab === "evidence" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Extracted & Manual Evidence Items</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-white/[0.06] p-0">
                {evidence.length === 0 ? (
                  <p className="p-5 text-xs text-slate-400">
                    No evidence extracted yet. Upload a document or add manual structured evidence.
                  </p>
                ) : (
                  evidence.map((item) => (
                    <div key={item.id} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#F4F4F0]">
                            {item.field_name}
                          </span>
                          <Badge variant="slate">{item.evidence_class}</Badge>
                          {item.is_manual && <Badge variant="amber">MANUAL</Badge>}
                          <Badge variant={statusBadgeVariant(item.verification_status)}>
                            {item.verification_status}
                          </Badge>
                        </div>
                        <span className="font-mono text-sm font-semibold text-sky-200">
                          {item.currency
                            ? formatCurrency(item.value_numeric || item.value_raw, item.currency)
                            : item.value_raw}
                        </span>
                      </div>
                      {item.supporting_snippet && (
                        <p className="rounded-lg border border-white/[0.06] bg-[#080A10] px-2.5 py-1.5 font-mono text-[11px] text-slate-300">
                          “{item.supporting_snippet}”
                          {item.source_page ? ` (Page ${item.source_page})` : ""}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span>
                          Method: {item.extraction_method} · Confidence:{" "}
                          {Math.round(item.extraction_confidence * 100)}% · Ambiguity:{" "}
                          {item.ambiguity_status}
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => handleInspectProvenance(item.id)}
                            className="font-mono font-medium text-sky-300 hover:underline cursor-pointer"
                          >
                            Inspect Provenance
                          </button>
                          {item.verification_status !== "VERIFIED" && (
                            <button
                              onClick={() => handleVerifyEvidence(item.id)}
                              disabled={busy === `verify-${item.id}`}
                              className="font-mono font-medium text-emerald-300 hover:underline cursor-pointer"
                            >
                              Verify Fact
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Extraction Confidence Profile (Dither Kit)</CardTitle>
              </CardHeader>
              <CardContent>
                <EvidenceConfidenceDitherChart items={evidence} />
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Provenance Inspector</CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-2.5">
                {!provenance ? (
                  <p className="text-slate-400">
                    Select “Inspect Provenance” on any evidence item to verify its source hash and
                    transformation history.
                  </p>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Integrity Check</span>
                      <Badge variant={provenance.integrity_verification?.valid ? "teal" : "red"}>
                        {provenance.integrity_verification?.valid ? "CONSISTENT" : "MISMATCH"}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-slate-400">Provenance Hash</p>
                      <p className="font-mono text-[11px] break-all text-violet-200">
                        {provenance.integrity_hash}
                      </p>
                    </div>
                    {provenance.original_document_hash && (
                      <div>
                        <p className="text-slate-400">Document SHA-256</p>
                        <p className="font-mono text-[11px] break-all text-slate-300">
                          {provenance.original_document_hash}
                        </p>
                      </div>
                    )}
                    <div>
                      <p className="text-slate-400">Extractor</p>
                      <p className="font-mono text-slate-200">
                        {provenance.extraction_method} ({provenance.extractor_version})
                      </p>
                    </div>
                    {provenance.integrity_verification?.disclosure && (
                      <p className="rounded-lg border border-white/[0.06] bg-[#080A10] p-2.5 text-[11px] text-slate-400">
                        {provenance.integrity_verification.disclosure}
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Add Manual Structured Evidence</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleManualEvidence} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-medium text-slate-300 mb-1">Field Name</label>
                    <Input value={manualField} onChange={(e) => setManualField(e.target.value)} required />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-medium text-slate-300 mb-1">Category</label>
                      <Input value={manualCategory} onChange={(e) => setManualCategory(e.target.value)} />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-300 mb-1">Type</label>
                      <select
                        value={manualType}
                        onChange={(e) => setManualType(e.target.value)}
                        className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0C12] px-2 text-xs text-[#F4F4F0]"
                      >
                        <option value="currency">currency</option>
                        <option value="string">string</option>
                        <option value="number">number</option>
                        <option value="boolean">boolean</option>
                        <option value="date">date</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-300 mb-1">Value</label>
                    <Input
                      placeholder="e.g. 12000"
                      value={manualValue}
                      onChange={(e) => setManualValue(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" variant="outline" className="w-full" disabled={busy === "manual"}>
                    Record Manual Evidence
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB: Documents */}
      {tab === "documents" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Uploaded Source Documents</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-white/[0.06] p-0">
              {documents.map((doc) => (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                      <p className="text-sm font-medium text-[#F4F4F0] truncate">
                        {doc.original_filename}
                      </p>
                      <Badge variant={statusBadgeVariant(doc.extraction_status)}>
                        {doc.extraction_status}
                      </Badge>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      {doc.document_type} · {doc.mime_type} · SHA-256: {shortHash(doc.sha256_hash, 16)}
                      {doc.page_count ? ` · ${doc.page_count} page(s)` : ""}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleExtract(doc.id)}
                    disabled={busy === `extract-${doc.id}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {busy === `extract-${doc.id}` ? "Extracting…" : "Extract Facts"}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upload Evidence Document</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpload} className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Document Type</label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0C12] px-2 text-xs text-[#F4F4F0]"
                  >
                    <option value="application_form">Application Form</option>
                    <option value="bank_statement">Bank Statement</option>
                    <option value="employment_letter">Employment Letter</option>
                    <option value="identity_document">Identity Document</option>
                    <option value="supporting_document">Supporting Document</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-300 mb-1">File (PDF, CSV, JSON)</label>
                  <input
                    type="file"
                    accept=".pdf,.csv,.json"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-md file:border file:border-white/15 file:bg-white/5 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-200"
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  className="w-full"
                  disabled={!uploadFile || busy === "upload"}
                >
                  <Upload className="h-3.5 w-3.5" />
                  {busy === "upload" ? "Uploading…" : "Upload Document"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: Conflicts & Missing */}
      {tab === "conflicts" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-red-400/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-red-400" />
                Detected Evidence Conflicts ({conflicts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {conflicts.length === 0 ? (
                <p className="text-xs text-slate-400">No conflicts detected.</p>
              ) : (
                conflicts.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-red-400/30 bg-red-500/[0.07] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-red-200">
                        {c.conflict_type} · {c.field_name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="red">{c.severity}</Badge>
                        <Badge variant={statusBadgeVariant(c.status)}>{c.status}</Badge>
                      </div>
                    </div>
                    <p className="text-xs text-slate-200">{c.description}</p>
                    <p className="font-mono text-[11px] text-slate-400">
                      Tolerance: {c.tolerance_applied || "strict"} · Evidence IDs: {c.evidence_ids.length}
                    </p>
                    {c.resolution_rationale && (
                      <p className="rounded-lg border border-white/10 bg-[#0A0C12] p-2.5 text-xs text-slate-200">
                        Human rationale: {c.resolution_rationale}
                      </p>
                    )}
                    {resolvingId === c.id ? (
                      <div className="space-y-2 pt-2">
                        <Input
                          placeholder="Enter human review rationale…"
                          value={rationale}
                          onChange={(e) => setRationale(e.target.value)}
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleResolveConflict(c.id, "RESOLVED")}
                          >
                            Mark Resolved
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleResolveConflict(c.id, "UNDER_REVIEW")}
                          >
                            Under Review
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setResolvingId(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setResolvingId(c.id)}>
                        Record Human Review
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-amber-400/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Missing & Incomplete Requirements ({missing.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {missing.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" /> All configured policy requirements are satisfied.
                </div>
              ) : (
                missing.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-amber-200">
                        {m.requirement_key}
                      </span>
                      <Badge variant="amber">{m.status}</Badge>
                    </div>
                    <p className="text-xs text-slate-200">{m.description}</p>
                    <p className="font-mono text-[11px] text-amber-300">Reason: {m.reason_code}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: Evidence Graph */}
      {tab === "graph" && graph && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-violet-300" />
              Interactive Evidence Provenance & Decision Graph
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EvidenceGraphCanvas graph={graph} />
          </CardContent>
        </Card>
      )}

      {/* TAB: Decisions */}
      {tab === "decisions" && (
        <Card>
          <CardHeader>
            <CardTitle>Decision Run History</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-white/[0.06] p-0">
            {decisions.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No decisions executed yet for this case.</p>
            ) : (
              decisions.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={statusBadgeVariant(d.decision_state)}>{d.decision_state}</Badge>
                      <span className="text-xs text-slate-500">{formatDateTime(d.created_at)}</span>
                    </div>
                    <p className="text-sm text-[#F4F4F0]">{d.summary}</p>
                    <p className="font-mono text-[11px] text-slate-400">
                      Reasons: {d.reason_codes.join(", ")}
                    </p>
                  </div>
                  <Link href={`/decisions/${d.id}`}>
                    <Button size="sm" variant="primary">
                      Open Decision Explorer →
                    </Button>
                  </Link>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
