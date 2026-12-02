"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, BarChart3 } from "lucide-react";
import { api } from "@/lib/api";
import type { CalibrationReport, ErrorAttributionSummary } from "@/types/api";
import { CalibrationReliabilityChart, ErrorAttributionChart } from "@/components/charts/CalibrationChart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime, statusBadgeVariant } from "@/lib/utils";

export default function CalibrationPage() {
  const [cal, setCal] = useState<CalibrationReport | null>(null);
  const [attr, setAttr] = useState<ErrorAttributionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.analyticsCalibration(), api.analyticsErrorAttribution()])
      .then(([c, a]) => {
        setCal(c);
        setAttr(a);
      })
      .catch((err) => setError(err.message || "Failed to load calibration analytics"));
  }, []);

  if (error) {
    return (
      <div className="rounded-lg border border-red-400/35 bg-red-500/10 p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }
  if (!cal || !attr) {
    return <div className="py-12 text-center text-sm text-slate-400">Computing calibration analytics…</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
          Confidence Calibration & Error Attribution
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Sample-size-gated reliability metrics rendered with Dither Kit. TrustChain AI never reports
          unsupported probabilities.
        </p>
      </div>

      <Card className="border-amber-400/30 bg-amber-400/[0.06]">
        <CardContent className="flex items-start gap-3 p-4 text-xs text-amber-100">
          <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-200">
              Calibration Status: {cal.calibration_status} ({cal.sample_size} observed outcome
              {cal.sample_size === 1 ? "" : "s"}, {cal.simulated_sample_count} simulated)
            </p>
            <p className="mt-1 text-amber-100/80">{cal.limitation_notice}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Observed Sample Size</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#F4F4F0]">
              {cal.sample_size} / {cal.minimum_required_samples}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Calibration Status</p>
            <div className="mt-2">
              <Badge variant={statusBadgeVariant(cal.calibration_status)}>{cal.calibration_status}</Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Brier Score</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-sky-300">
              {cal.brier_score !== null ? cal.brier_score : "Withheld"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-slate-400">Expected Calibration Error</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-violet-300">
              {cal.expected_calibration_error !== null ? cal.expected_calibration_error : "Withheld"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sky-300" />
              Calibration Reliability Bins (Dither Kit)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CalibrationReliabilityChart report={cal} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Error Attribution Breakdown ({attr.total_attributions} total)</CardTitle>
          </CardHeader>
          <CardContent>
            <ErrorAttributionChart data={attr} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Predicted vs. Observed Outcome Ledger</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] font-mono uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Predicted State</th>
                <th className="px-4 py-3">Observed Outcome</th>
                <th className="px-4 py-3">Discrepancy</th>
                <th className="px-4 py-3">Source Type</th>
                <th className="px-4 py-3">Verified At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {cal.predicted_vs_observed.map((row) => (
                <tr key={row.outcome_id} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3 font-mono font-semibold text-[#F4F4F0]">
                    {row.predicted_state}
                  </td>
                  <td className="px-4 py-3 font-mono text-sky-200">{row.actual_outcome}</td>
                  <td className="px-4 py-3">
                    <Badge variant={row.discrepancy_detected ? "red" : "teal"}>
                      {row.discrepancy_detected ? "DISCREPANCY" : "ALIGNED"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={row.is_simulated ? "amber" : "slate"}>
                      {row.is_simulated ? "SIMULATED" : "VERIFIED"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {formatDateTime(row.verification_timestamp)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
