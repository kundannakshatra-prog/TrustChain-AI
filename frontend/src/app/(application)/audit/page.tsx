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
    return (
      <div className="rounded-lg border border-red-400/35 bg-red-500/10 p-6 text-sm text-red-200">
        {error}
      </div>
    );
  }
  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-400">Verifying hash-linked audit log…</div>;
  }

  const cv = data.chain_verification;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
            Audit Trail & Integrity
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Append-only hash-linked event sequence for every case, extraction, policy, and decision.
          </p>
        </div>
        <Button variant="outline" onClick={exportJson}>
          <Download className="h-4 w-4" />
          Export Audit JSON
        </Button>
      </div>

      <Card
        className={
          cv.valid
            ? "border-emerald-400/30 bg-emerald-500/[0.06]"
            : "border-red-400/35 bg-red-500/[0.08]"
        }
      >
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            {cv.valid ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400 mt-0.5 shrink-0" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-red-400 mt-0.5 shrink-0" />
            )}
            <div>
              <p className="font-display text-sm font-semibold text-[#F4F4F0]">
                {cv.valid
                  ? `Hash Chain Verified (${cv.checked_events} sequential events)`
                  : `Hash Chain Broken at Sequence #${cv.broken_at_sequence}`}
              </p>
              <p className="mt-1 text-xs text-slate-300">{cv.limitation_note}</p>
            </div>
          </div>
          {cv.latest_hash && (
            <span className="font-mono text-xs text-slate-400">Head: {shortHash(cv.latest_hash, 18)}</span>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-violet-300" />
            Chronological Audit Events
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] font-mono uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Seq</th>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Prev Hash</th>
                <th className="px-4 py-3">Event Hash</th>
                <th className="px-4 py-3">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {data.events.map((ev) => (
                <tr key={ev.id} className="hover:bg-white/[0.03] align-top">
                  <td className="px-4 py-3 font-mono font-semibold text-[#F4F4F0]">
                    #{ev.sequence_number}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="violet">{ev.event_type}</Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                    {formatDateTime(ev.timestamp)}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {shortHash(ev.previous_event_hash, 10)}
                  </td>
                  <td className="px-4 py-3 font-mono text-sky-300">
                    {shortHash(ev.current_event_hash, 10)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400 max-w-md break-all">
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
