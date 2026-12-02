"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import type { AnalyticsOverview, OutcomeItem } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";

const ACTUAL_OUTCOME_OPTIONS = [
  "APPROVED_AND_PERFORMING",
  "APPROVED_WITH_DEFAULT",
  "REJECTED_CONFIRMED_RISK",
  "REJECTED_FALSE_POSITIVE",
  "INCOME_DISCREPANCY_CONFIRMED",
  "FRAUD_CONFIRMED",
  "WITHDRAWN",
];

const ATTRIBUTION_CATEGORIES = [
  "",
  "EXTRACTION_ERROR",
  "SOURCE_QUALITY_ERROR",
  "MISSING_EVIDENCE",
  "CONFLICT_MISSED",
  "POLICY_ERROR",
  "HUMAN_REVIEW_ERROR",
  "UNKNOWN",
];

export default function OutcomesPage() {
  const [outcomes, setOutcomes] = useState<OutcomeItem[]>([]);
  const [decisions, setDecisions] = useState<AnalyticsOverview["recent_decisions"]>([]);
  const [decisionId, setDecisionId] = useState("");
  const [actualOutcome, setActualOutcome] = useState("INCOME_DISCREPANCY_CONFIRMED");
  const [source, setSource] = useState("Post-Decision Verification Audit");
  const [notes, setNotes] = useState("");
  const [isSimulated, setIsSimulated] = useState(true);
  const [attrCategory, setAttrCategory] = useState("SOURCE_QUALITY_ERROR");
  const [attrDesc, setAttrDesc] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [outs, overview] = await Promise.all([api.listOutcomes(), api.analyticsOverview()]);
      setOutcomes(outs);
      setDecisions(overview.recent_decisions);
      if (!decisionId && overview.recent_decisions.length > 0) {
        setDecisionId(overview.recent_decisions[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load outcomes");
    }
  }, [decisionId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!decisionId) return;
    setSaving(true);
    setError(null);
    try {
      await api.createOutcome(decisionId, {
        actual_outcome: actualOutcome,
        verification_source: source,
        notes: notes || undefined,
        is_simulated: isSimulated,
        error_attribution_category: attrCategory || undefined,
        error_attribution_description: attrDesc || undefined,
      });
      setNotes("");
      setAttrDesc("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record outcome");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
          Outcome Feedback & Error Attribution
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Record verified real-world or simulated outcomes without mutating historical decisions.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-400/35 bg-red-500/10 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-violet-300" />
            Record Observed Outcome
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div>
              <label className="block font-medium text-slate-300 mb-1">Decision Run</label>
              <select
                value={decisionId}
                onChange={(e) => setDecisionId(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0C12] px-2.5 text-xs text-[#F4F4F0]"
                required
              >
                {decisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.decision_state} · {d.id.slice(0, 8)} ({formatDateTime(d.created_at)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Actual Outcome</label>
              <select
                value={actualOutcome}
                onChange={(e) => setActualOutcome(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0C12] px-2.5 text-xs text-[#F4F4F0]"
              >
                {ACTUAL_OUTCOME_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Verification Source</label>
              <Input value={source} onChange={(e) => setSource(e.target.value)} required />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Error Attribution Category</label>
              <select
                value={attrCategory}
                onChange={(e) => setAttrCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/12 bg-[#0A0C12] px-2.5 text-xs text-[#F4F4F0]"
              >
                {ATTRIBUTION_CATEGORIES.map((cat) => (
                  <option key={cat || "none"} value={cat}>
                    {cat || "None (no error attribution)"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Attribution Notes</label>
              <Input
                placeholder="Root cause explanation…"
                value={attrDesc}
                onChange={(e) => setAttrDesc(e.target.value)}
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">Outcome Notes</label>
              <Input placeholder="Verification context…" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={isSimulated}
                  onChange={(e) => setIsSimulated(e.target.checked)}
                />
                Mark as simulated demonstration outcome
              </label>
              <Button type="submit" variant="primary" disabled={saving || !decisionId}>
                {saving ? "Recording…" : "Record Outcome"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recorded Outcomes ({outcomes.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-white/[0.06] p-0">
          {outcomes.length === 0 ? (
            <p className="p-5 text-xs text-slate-400">No outcomes recorded yet.</p>
          ) : (
            outcomes.map((o) => (
              <div key={o.id} className="p-5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="violet">Predicted: {o.predicted_outcome}</Badge>
                    <Badge variant={o.discrepancy_detected ? "red" : "teal"}>
                      Observed: {o.actual_outcome}
                    </Badge>
                    {o.is_simulated && <Badge variant="amber">SIMULATED</Badge>}
                  </div>
                  <span className="text-slate-500">{formatDateTime(o.verification_timestamp)}</span>
                </div>
                <p className="text-slate-300">
                  Source: <span className="font-medium text-[#F4F4F0]">{o.verification_source}</span>
                  {o.notes ? ` — ${o.notes}` : ""}
                </p>
                {o.attributions.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {o.attributions.map((a) => (
                      <div
                        key={a.id}
                        className="rounded-lg border border-white/10 bg-[#0A0C12] px-2.5 py-1.5"
                      >
                        <span className="font-mono font-semibold text-sky-300">{a.category}:</span>{" "}
                        <span className="text-slate-300">{a.description}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
