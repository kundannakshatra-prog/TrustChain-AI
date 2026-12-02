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
import type { CalibrationReport, ErrorAttributionSummary } from "@/types/api";

const ATTRIBUTION_CONFIG: ChartConfig = {
  count: { label: "Attributed Cases", color: "purple" },
};

const CALIBRATION_CONFIG: ChartConfig = {
  mean_predicted: { label: "Mean Extraction Conf.", color: "blue" },
  observed_rate: { label: "Observed Positive Rate", color: "green" },
};

export function ErrorAttributionChart({ data }: { data: ErrorAttributionSummary }) {
  const chartData = data.by_category.map((row) => ({
    label: row.category.replace(/_ERROR/g, "").replace(/_/g, " "),
    count: row.count,
  }));

  return (
    <div className="h-64 w-full">
      <BarChart data={chartData} config={ATTRIBUTION_CONFIG} bloom="low" className="h-full w-full">
        <Grid />
        <XAxis dataKey="label" maxTicks={7} />
        <YAxis />
        <Bar dataKey="count" variant="gradient" isClickable />
        <Tooltip labelKey="label" variant="frosted-glass" />
      </BarChart>
    </div>
  );
}

export function CalibrationReliabilityChart({ report }: { report: CalibrationReport }) {
  if (!report.reliability_bins || report.reliability_bins.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-amber-400/35 bg-amber-400/[0.06] p-6 text-center">
        <div className="max-w-md space-y-1.5">
          <p className="font-display text-sm font-semibold text-amber-200">
            Reliability Curve Withheld ({report.sample_size} / {report.minimum_required_samples} samples)
          </p>
          <p className="text-xs leading-relaxed text-amber-200/80">{report.limitation_notice}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <BarChart data={report.reliability_bins} config={CALIBRATION_CONFIG} bloom="low" className="h-full w-full">
        <Grid />
        <XAxis dataKey="bin" />
        <YAxis />
        <Bar dataKey="mean_predicted" variant="dotted" />
        <Bar dataKey="observed_rate" variant="hatched" />
        <Legend />
        <Tooltip labelKey="bin" variant="frosted-glass" />
      </BarChart>
    </div>
  );
}
