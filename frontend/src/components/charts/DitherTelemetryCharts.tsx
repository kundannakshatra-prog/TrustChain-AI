"use client";

import React from "react";
import {
  Bar,
  BarChart,
  Grid,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
  type ChartConfig,
} from "@/components/dither-kit";

const EVIDENCE_CONF_CONFIG: ChartConfig = {
  confidence: { label: "Extraction Confidence (%)", color: "blue" },
};

const CASE_SIGNAL_CONFIG: ChartConfig = {
  count: { label: "Observed Records", color: "purple" },
};

export function EvidenceConfidenceDitherChart({
  items,
}: {
  items: Array<{ field_name: string; extraction_confidence: number }>;
}) {
  if (!items || items.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border border-white/10 bg-white/[0.02] text-xs text-slate-400">
        No extracted evidence items available to plot.
      </div>
    );
  }

  const data = items.slice(0, 8).map((item) => ({
    field: item.field_name.replace(/_/g, " ").slice(0, 14),
    confidence: Math.round(item.extraction_confidence * 100),
  }));

  return (
    <div className="h-56 w-full">
      <BarChart data={data} config={EVIDENCE_CONF_CONFIG} bloom="low" className="h-full w-full">
        <Grid />
        <XAxis dataKey="field" maxTicks={6} />
        <YAxis />
        <Bar dataKey="confidence" variant="dotted" />
        <Tooltip labelKey="field" variant="frosted-glass" />
      </BarChart>
    </div>
  );
}

export function AuditSignalsDitherChart({
  metrics,
}: {
  metrics: {
    total_cases: number;
    cases_requiring_review: number;
    open_conflicts: number;
    missing_requirements: number;
    total_documents: number;
    total_evidence_items: number;
  };
}) {
  const data = [
    { metric: "Cases", count: metrics.total_cases },
    { metric: "Review", count: metrics.cases_requiring_review },
    { metric: "Docs", count: metrics.total_documents },
    { metric: "Evidence", count: metrics.total_evidence_items },
    { metric: "Conflicts", count: metrics.open_conflicts },
    { metric: "Missing", count: metrics.missing_requirements },
  ];

  return (
    <div className="h-56 w-full">
      <BarChart data={data} config={CASE_SIGNAL_CONFIG} bloom="low" className="h-full w-full">
        <Grid />
        <XAxis dataKey="metric" />
        <YAxis />
        <Bar dataKey="count" variant="hatched" isClickable />
        <Legend />
        <Tooltip labelKey="metric" variant="frosted-glass" />
      </BarChart>
    </div>
  );
}
