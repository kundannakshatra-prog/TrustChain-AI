"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, Download, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import type { DecisionItem, DecisionTraceItem } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime, statusBadgeVariant } from "@/lib/utils";

export default function DecisionExplorerPage() {
  const params = useParams<{ id: string }>();
  const decisionId = params.id;

  const [decision, setDecision] = useState<DecisionItem | null>(null);
  const [trace, setTrace] = useState<DecisionTraceItem | null>(null);
  const [integrity, setIntegrity] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      api.getDecision(decisionId),
      api.getDecisionTrace(decisionId),
      api.verifyDecisionIntegrity(decisionId),
    ])
      .then(([d, t, i]) => {
        setDecision(d);
        setTrace(t);
        setIntegrity(i);
      })
      .catch((err) => setError(err.message || "Failed to load decision"));
  }, [decisionId]);

  function downloadTraceJson() {
    if (!trace) return;
    const blob = new Blob([JSON.stringify(trace.trace_payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `decision-trace-${decisionId.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-400/35 bg-red-500/10 p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }
  if (!decision) {
    return <div className="py-12 text-center text-sm text-slate-400">Loading decision trace…</div>;
  }

  const u = decision.uncertainty_json;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusBadgeVariant(decision.decision_state)}>{decision.decision_state}</Badge>
            <Badge variant="slate">Human Review: {decision.human_review_status}</Badge>
            {integrity && (
              <Badge variant={integrity.overall_valid ? "teal" : "red"}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {integrity.overall_valid ? "Trace & Audit Chain Verified" : "Integrity Mismatch"}
              </Badge>
            )}
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
            Decision Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-400">{decision.summary}</p>
        </div>

        <div className="flex items-center gap-2">
          <Link href={`/cases/${decision.case_id}`}>
            <Button variant="outline">Back to Case</Button>
          </Link>
          <Button variant="primary" onClick={downloadTraceJson}>
            <Download className="h-4 w-4" />
            Export Trace JSON
          </Button>
        </div>
      </div>

      {/* Uncertainty Dimensions */}
      <Card>
        <CardHeader>
          <CardTitle>Independent Uncertainty Dimensions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
            <div className="rounded-lg border border-white/[0.08] bg-[#0A0C12] p-3.5">
              <p className="text-slate-400">Extraction Confidence</p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#F4F4F0]">
                {u.extraction_confidence.mean !== null
                  ? `${Math.round(u.extraction_confidence.mean * 100)}%`
                  : "—"}
              </p>
              <p className="text-[11px] text-slate-500">
                Min:{" "}
                {u.extraction_confidence.min !== null
                  ? `${Math.round(u.extraction_confidence.min * 100)}%`
                  : "—"}{" "}
                · Ambiguous: {u.extraction_confidence.ambiguous_count}
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#0A0C12] p-3.5">
              <p className="text-slate-400">Evidence Completeness</p>
              <p className="mt-1 font-mono text-lg font-semibold text-sky-300">
                {Math.round(u.evidence_completeness.ratio * 100)}%
              </p>
              <p className="text-[11px] text-slate-500">
                Missing/Incomplete: {u.evidence_completeness.missing_or_incomplete_count}
              </p>
            </div>

            <div className="rounded-lg border border-white/[0.08] bg-[#0A0C12] p-3.5">
              <p className="text-slate-400">Source Reliability</p>
              <p className="mt-1 font-mono text-lg font-semibold text-emerald-300">
                {u.source_reliability.verified_count}/{u.source_reliability.total_evidence}
              </p>
              <p className="text-[11px] text-slate-500">
                Human-verified · Manual: {u.source_reliability.manual_entry_count}
              </p>
            </div>

            <div className="rounded-lg border border-red-400/25 bg-red-500/[0.06] p-3.5">
              <p className="text-red-300">Conflict Severity</p>
              <p className="mt-1 font-mono text-lg font-semibold text-red-200">
                {u.conflict_severity.highest_severity}
              </p>
              <p className="text-[11px] text-red-200/70">
                Open conflicts: {u.conflict_severity.open_conflict_count}
              </p>
            </div>

            <div className="rounded-lg border border-amber-400/30 bg-amber-400/[0.06] p-3.5">
              <p className="text-amber-300">Outcome Calibration</p>
              <p className="mt-1 font-mono text-sm font-semibold text-amber-200">
                {u.outcome_calibration.status}
              </p>
              <p className="text-[11px] text-amber-200/75">
                Samples: {u.outcome_calibration.sample_size} /{" "}
                {u.outcome_calibration.minimum_required_samples}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-400">{u.methodology_note}</p>
        </CardContent>
      </Card>

      {/* Policy Checks */}
      <Card>
        <CardHeader>
          <CardTitle>Deterministic Policy Checks</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-white/[0.06] p-0">
          {decision.policy_checks_json.map((chk) => (
            <div key={chk.check_id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-xs">
              <div>
                <p className="font-semibold text-[#F4F4F0]">{chk.label}</p>
                <p className="mt-0.5 text-slate-400">{chk.details}</p>
                {chk.reason_code && (
                  <p className="mt-1 font-mono text-[11px] text-amber-300">
                    Reason: {chk.reason_code}
                  </p>
                )}
              </div>
              <Badge variant={statusBadgeVariant(chk.status)}>{chk.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Machine-readable Decision Trace */}
      {trace && (
        <Card>
          <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Machine-Readable Decision Trace (v{trace.schema_version})
            </CardTitle>
            <span className="font-mono text-[11px] text-slate-400">
              SHA-256: {trace.trace_hash.slice(0, 24)}… · {formatDateTime(trace.created_at)}
            </span>
          </CardHeader>
          <CardContent>
            <pre className="max-h-[420px] overflow-auto rounded-xl border border-white/[0.08] bg-[#06070B] p-4 font-mono text-xs text-sky-100">
              {JSON.stringify(trace.trace_payload, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
