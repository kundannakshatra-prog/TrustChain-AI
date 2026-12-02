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
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">{error}</div>
    );
  }

  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading live audit metrics…</div>;
  }

  const m = data.metrics;
  const stats = [
    { label: "Total Cases", value: m.total_cases, icon: Briefcase, tone: "text-slate-900" },
    { label: "Review Required", value: m.cases_requiring_review, icon: AlertTriangle, tone: "text-amber-700" },
    { label: "Open Conflicts", value: m.open_conflicts, icon: ShieldAlert, tone: "text-red-700" },
    { label: "Missing Requirements", value: m.missing_requirements, icon: FileWarning, tone: "text-amber-700" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Decision Audit Overview</h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time operational metrics from PostgreSQL/SQLAlchemy backend state.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/cases">
            <Button variant="primary">
              Manage Cases
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                    {s.label}
                  </span>
                  <Icon className="h-4 w-4 text-slate-400" />
                </div>
                <p className={`mt-2 text-3xl font-semibold tracking-tight ${s.tone}`}>{s.value}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* System Status Banner */}
      <Card>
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
        <CardContent className="grid gap-4 sm:grid-cols-3 text-xs">
          <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-500">Audit Events Verified</p>
            <p className="mt-1 text-base font-semibold text-slate-900 font-mono">
              {data.system_status.audit_events_verified}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-500">AI Extraction Provider</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {data.system_status.gemini_configured
                ? `Gemini (${data.system_status.gemini_model})`
                : "Deterministic Fallback (No GEMINI_API_KEY)"}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-500">Published Policies · Evidence Items</p>
            <p className="mt-1 text-base font-semibold text-slate-900 font-mono">
              {m.published_policies} policies · {m.total_evidence_items} facts
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Recent Decisions & Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Decision Runs</CardTitle>
            <Link href="/cases" className="text-xs font-medium text-teal-700 hover:underline">
              View cases →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {data.recent_decisions.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">No decisions executed yet.</p>
            ) : (
              data.recent_decisions.map((d) => (
                <Link
                  key={d.id}
                  href={`/decisions/${d.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant={statusBadgeVariant(d.decision_state)}>{d.decision_state}</Badge>
                      {d.is_demo && <Badge variant="slate">DEMO FIXTURE</Badge>}
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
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
            <Link href="/audit" className="text-xs font-medium text-teal-700 hover:underline">
              Audit explorer →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {data.recent_activity.map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-700 shrink-0" />
                  <span className="font-mono text-slate-400">#{ev.sequence_number}</span>
                  <span className="font-medium text-slate-800 truncate">{ev.event_type}</span>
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
