"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { AuditSignalsDitherChart } from "@/components/charts/DitherTelemetryCharts";
import { api } from "@/lib/api";
import type { AnalyticsOverview } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime, statusBadgeVariant } from "@/lib/utils";

export default function DashboardPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .analyticsOverview()
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load dashboard overview"));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-red-400/35 bg-red-500/10 p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }

  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-400">Loading live audit metrics…</div>;
  }

  const m = data.metrics;
  const stats = [
    { label: "Total Cases", value: m.total_cases, icon: Briefcase, tone: "text-[#F4F4F0]" },
    { label: "Review Required", value: m.cases_requiring_review, icon: AlertTriangle, tone: "text-amber-300" },
    { label: "Open Conflicts", value: m.open_conflicts, icon: ShieldAlert, tone: "text-red-300" },
    { label: "Missing Requirements", value: m.missing_requirements, icon: FileWarning, tone: "text-amber-300" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
            Decision Audit Overview
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time operational metrics from the FastAPI & SQLAlchemy backend.
          </p>
        </div>
        <Link href="/cases">
          <Button variant="primary">
            Manage Cases
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    {s.label}
                  </span>
                  <Icon className="h-4 w-4 text-slate-500" />
                </div>
                <p className={`mt-2 font-display text-3xl font-semibold tracking-tight ${s.tone}`}>
                  {s.value}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* System Status + Dither Signals Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>System & Integrity Status</CardTitle>
            <Badge variant={data.system_status.audit_chain_valid ? "teal" : "red"}>
              {data.system_status.audit_chain_valid ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Audit Chain Valid
                </>
              ) : (
                "Audit Chain Mismatch"
              )}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="rounded-lg border border-white/[0.07] bg-[#0A0C12] p-3.5">
              <p className="text-slate-400">Audit Events Verified</p>
              <p className="mt-1 font-mono text-lg font-semibold text-[#F4F4F0]">
                {data.system_status.audit_events_verified}
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.07] bg-[#0A0C12] p-3.5">
              <p className="text-slate-400">AI Extraction Provider</p>
              <p className="mt-1 text-sm font-semibold text-sky-200">
                {data.system_status.gemini_configured
                  ? `Gemini (${data.system_status.gemini_model})`
                  : "Deterministic Fallback (No GEMINI_API_KEY)"}
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.07] bg-[#0A0C12] p-3.5">
              <p className="text-slate-400">Published Policies · Evidence Items</p>
              <p className="mt-1 font-mono text-base font-semibold text-violet-200">
                {m.published_policies} policies · {m.total_evidence_items} facts
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Live Audit Telemetry Distribution (Dither Kit)</CardTitle>
          </CardHeader>
          <CardContent>
            <AuditSignalsDitherChart metrics={m} />
          </CardContent>
        </Card>
      </div>

      {/* Recent Decisions & Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Decision Runs</CardTitle>
            <Link href="/cases" className="font-mono text-xs text-sky-300 hover:underline">
              View cases →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-white/[0.06] p-0">
            {data.recent_decisions.length === 0 ? (
              <p className="p-5 text-xs text-slate-400">No decisions executed yet.</p>
            ) : (
              data.recent_decisions.map((d) => (
                <Link
                  key={d.id}
                  href={`/decisions/${d.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-white/[0.03] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant={statusBadgeVariant(d.decision_state)}>{d.decision_state}</Badge>
                      {d.is_demo && <Badge variant="slate">DEMO FIXTURE</Badge>}
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-slate-400">
                      {d.reason_codes.join(", ")}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">{formatDateTime(d.created_at)}</span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Hash-Linked Processing Activity</CardTitle>
            <Link href="/audit" className="font-mono text-xs text-sky-300 hover:underline">
              Audit explorer →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-white/[0.06] p-0">
            {data.recent_activity.map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span className="font-mono text-slate-500">#{ev.sequence_number}</span>
                  <span className="font-medium text-slate-200 truncate">{ev.event_type}</span>
                </div>
                <span className="shrink-0 text-slate-500">{formatDateTime(ev.timestamp)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
