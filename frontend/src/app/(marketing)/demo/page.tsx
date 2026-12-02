"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { DitherButton } from "@/components/dither-kit";
import { EvidenceConfidenceDitherChart } from "@/components/charts/DitherTelemetryCharts";
import { EvidenceGraphCanvas } from "@/components/graphs/EvidenceGraphCanvas";
import { api } from "@/lib/api";
import type { EvidenceGraphData } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, shortHash, statusBadgeVariant } from "@/lib/utils";

interface DemoPayload {
  seeded: boolean;
  message?: string;
  synthetic_data_notice?: string;
  case?: {
    id: string;
    reference_code: string;
    applicant_name: string;
    loan_purpose: string;
    requested_amount: string;
    currency: string;
    status: string;
  };
  documents?: Array<{
    id: string;
    filename: string;
    document_type: string;
    sha256_hash: string;
    page_count: number | null;
    extraction_status: string;
  }>;
  evidence?: Array<{
    id: string;
    field_name: string;
    value_raw: string;
    currency: string | null;
    source_page: number | null;
    supporting_snippet: string | null;
    extraction_confidence: number;
    provenance_hash: string | null;
  }>;
  conflicts?: Array<{
    id: string;
    conflict_type: string;
    field_name: string;
    severity: string;
    status: string;
    description: string;
  }>;
  missing_requirements?: Array<{
    id: string;
    requirement_key: string;
    reason_code: string;
    status: string;
    description: string;
  }>;
  decision?: {
    id: string;
    decision_state: string;
    reason_codes: string[];
    summary: string;
    human_review_status: string;
  };
  trace_hash?: string;
  audit_integrity?: {
    valid: boolean;
    checked_events: number;
    limitation_note: string;
  };
  evidence_graph?: EvidenceGraphData;
  outcomes?: Array<{
    id: string;
    actual_outcome: string;
    predicted_outcome: string;
    is_simulated: boolean;
    verification_source: string;
    attributions: Array<{ category: string; description: string }>;
  }>;
  calibration?: {
    sample_size: number;
    minimum_required_samples: number;
    calibration_status: string;
    limitation_notice: string;
  };
}

export default function LiveDemoPage() {
  const [data, setData] = useState<DemoPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadScenario = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = (await api.getDemoScenario()) as unknown as DemoPayload;
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to TrustChain backend API at /api/v1/demo/scenario."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScenario();
  }, [loadScenario]);

  async function handleReset() {
    setResetting(true);
    setError(null);
    try {
      await api.resetDemoScenario();
      await loadScenario();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset demo environment");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge variant="amber">LIVE BACKEND-POWERED DEMONSTRATION · SYNTHETIC DATA</Badge>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#F4F4F0]">
            End-to-End Loan Decision Audit Demo
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            Connected directly to the live FastAPI backend, deterministic conflict detector,
            immutable policy engine, and SHA-256 hash-linked audit log.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleReset} disabled={resetting}>
            <RefreshCw className={`h-4 w-4 ${resetting ? "animate-spin" : ""}`} />
            {resetting ? "Replaying…" : "Reset & Replay Demo"}
          </Button>
          <Link href="/dashboard">
            <DitherButton
              color="purple"
              variant="gradient"
              className="h-9 rounded-lg px-4 text-xs font-semibold text-white"
            >
              Open Full App <ArrowRight className="ml-1 inline h-3.5 w-3.5" />
            </DitherButton>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/35 bg-red-500/10 p-5 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading && (
        <div className="py-12 text-center text-sm text-slate-400">Loading live backend scenario…</div>
      )}

      {data && !data.seeded && (
        <Card>
          <CardContent className="p-6 text-sm text-slate-300 space-y-3">
            <p>{data.message || "Demo environment is not seeded yet."}</p>
            <Button variant="primary" onClick={handleReset}>
              Seed Demo Environment Now
            </Button>
          </CardContent>
        </Card>
      )}

      {data && data.seeded && data.case && (
        <>
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.06] px-4 py-3 text-xs text-amber-200">
            {data.synthetic_data_notice}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Synthetic Case</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs">
                <p className="font-mono text-slate-400">{data.case.reference_code}</p>
                <p className="font-display text-lg font-semibold text-[#F4F4F0]">
                  {data.case.applicant_name}
                </p>
                <p className="text-slate-400">
                  {data.case.loan_purpose} ·{" "}
                  {formatCurrency(data.case.requested_amount, data.case.currency)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Deterministic Policy Outcome</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <Badge variant={statusBadgeVariant(data.decision?.decision_state || "")}>
                  {data.decision?.decision_state}
                </Badge>
                <p className="text-slate-300">{data.decision?.summary}</p>
                <p className="font-mono text-[11px] text-slate-500">
                  Trace SHA-256: {shortHash(data.trace_hash, 18)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Audit Chain Integrity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  {data.audit_integrity?.valid
                    ? `Verified (${data.audit_integrity.checked_events} hash-linked events)`
                    : "Chain Mismatch"}
                </div>
                <p className="text-slate-400">{data.audit_integrity?.limitation_note}</p>
              </CardContent>
            </Card>
          </div>

          {/* Conflicts, Missing Requirements & Dither Confidence Chart */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="border-red-400/25">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-red-400" />
                  Detected Income Discrepancy
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {data.conflicts?.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border border-red-400/30 bg-red-500/[0.08] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-red-200">{c.conflict_type}</span>
                      <Badge variant="red">{c.severity}</Badge>
                    </div>
                    <p className="text-slate-200">{c.description}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-amber-400/25">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  Incomplete Verification
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {data.missing_requirements?.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-amber-400/30 bg-amber-400/[0.07] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-amber-200">
                        {m.requirement_key}
                      </span>
                      <Badge variant="amber">{m.status}</Badge>
                    </div>
                    <p className="text-slate-200">{m.description}</p>
                    <p className="font-mono text-[11px] text-amber-300">Reason: {m.reason_code}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Evidence Extraction Confidence (Dither Kit)</CardTitle>
              </CardHeader>
              <CardContent>
                <EvidenceConfidenceDitherChart items={data.evidence || []} />
              </CardContent>
            </Card>
          </div>

          {data.evidence_graph && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-violet-300" />
                  Live Evidence Provenance Graph (React Flow + NetworkX)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <EvidenceGraphCanvas graph={data.evidence_graph} />
              </CardContent>
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Simulated Observed Outcome & Error Attribution</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {data.outcomes?.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-lg border border-white/10 bg-[#0A0C12] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="violet">Predicted: {o.predicted_outcome}</Badge>
                      <Badge variant="teal">Observed: {o.actual_outcome}</Badge>
                      {o.is_simulated && <Badge variant="amber">SIMULATED FIXTURE</Badge>}
                    </div>
                    <p className="text-slate-400">Source: {o.verification_source}</p>
                    {o.attributions.map((a, idx) => (
                      <p key={idx} className="font-mono text-[11px] text-slate-200">
                        Attribution [{a.category}]: {a.description}
                      </p>
                    ))}
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Calibration Sample-Size Safeguard</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Status</span>
                  <Badge variant="amber">{data.calibration?.calibration_status}</Badge>
                </div>
                <p className="font-mono text-[#F4F4F0]">
                  Samples: {data.calibration?.sample_size} / {data.calibration?.minimum_required_samples}{" "}
                  required
                </p>
                <p className="text-slate-400">{data.calibration?.limitation_notice}</p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
