"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Download, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import type { AuditEventsResponse } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime, shortHash } from "@/lib/utils";

export default function AuditExplorerPage() {
  const [data, setData] = useState<AuditEventsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listAuditEvents()
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load audit log"));
  }, []);

  function exportJson() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "trustchain-audit-log.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (error) {
    return <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-800">{error}</div>;
  }
  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-500">Verifying hash-linked audit log…</div>;
  }

  const cv = data.chain_verification;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Audit Trail & Integrity</h1>
          <p className="mt-1 text-sm text-slate-600">
            Append-only hash-linked event sequence for every case, extraction, policy, and decision.
          </p>
        </div>
        <Button variant="outline" onClick={exportJson}>
          <Download className="h-4 w-4" />
          Export Audit JSON
        </Button>
      </div>

      <Card className={cv.valid ? "border-teal-200 bg-teal-50/40" : "border-red-200 bg-red-50/40"}>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            {cv.valid ? (
              <CheckCircle2 className="h-5 w-5 text-teal-700 mt-0.5 shrink-0" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
            )}
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {cv.valid
                  ? `Hash Chain Verified (${cv.checked_events} sequential events)`
                  : `Hash Chain Broken at Sequence #${cv.broken_at_sequence}`}
              </p>
              <p className="mt-1 text-xs text-slate-600">{cv.limitation_note}</p>
            </div>
          </div>
          {cv.latest_hash && (
            <span className="font-mono text-xs text-slate-600">Head: {shortHash(cv.latest_hash, 18)}</span>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            Chronological Audit Events
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Seq</th>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Prev Hash</th>
                <th className="px-4 py-3">Event Hash</th>
                <th className="px-4 py-3">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.events.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50 align-top">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">#{ev.sequence_number}</td>
                  <td className="px-4 py-3">
                    <Badge variant="navy">{ev.event_type}</Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                    {formatDateTime(ev.timestamp)}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">{shortHash(ev.previous_event_hash, 10)}</td>
                  <td className="px-4 py-3 font-mono text-teal-800">{shortHash(ev.current_event_hash, 10)}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-md break-all">
                    {JSON.stringify(ev.event_payload)}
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
