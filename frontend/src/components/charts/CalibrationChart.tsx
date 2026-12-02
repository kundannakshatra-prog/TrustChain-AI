"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CalibrationReport, ErrorAttributionSummary } from "@/types/api";

export function ErrorAttributionChart({ data }: { data: ErrorAttributionSummary }) {
  const chartData = data.by_category.map((row) => ({
    name: row.category.replace(/_/g, " "),
    count: row.count,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 28 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 10, fill: "#475569" }}
            angle={-20}
            textAnchor="end"
            interval={0}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} />
          <Tooltip />
          <Bar dataKey="count" fill="#0f766e" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CalibrationReliabilityChart({ report }: { report: CalibrationReport }) {
  if (!report.reliability_bins || report.reliability_bins.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-amber-300 bg-amber-50/60 p-6 text-center">
        <div className="max-w-md space-y-1.5">
          <p className="text-sm font-semibold text-amber-900">
            Reliability Curve Withheld ({report.sample_size} / {report.minimum_required_samples} samples)
          </p>
          <p className="text-xs text-amber-800">{report.limitation_notice}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={report.reliability_bins} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="bin" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: "#475569" }} />
          <Tooltip />
          <Bar dataKey="mean_predicted" name="Mean Extraction Conf." fill="#0f172a" radius={[4, 4, 0, 0]} />
          <Bar dataKey="observed_rate" name="Observed Positive Rate" fill="#0f766e" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
