"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileSearch } from "lucide-react";
import { api } from "@/lib/api";
import type { CaseItem, EvidenceItem } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, statusBadgeVariant } from "@/lib/utils";

export default function EvidenceExplorerPage() {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>("");
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.listCases({ page_size: 50 }).then((res) => {
      setCases(res.items);
      if (res.items.length > 0) {
        setSelectedCaseId(res.items[0].id);
      }
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!selectedCaseId) return;
    api.listEvidence(selectedCaseId).then(setEvidence);
  }, [selectedCaseId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
            Evidence Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect extracted claims, verified facts, source pages, and confidence indicators.
          </p>
        </div>
        <select
          value={selectedCaseId}
          onChange={(e) => setSelectedCaseId(e.target.value)}
          className="h-9 rounded-lg border border-white/12 bg-[#0A0C12] px-3 text-sm text-[#F4F4F0]"
        >
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.reference_code} — {c.applicant_name}
            </option>
          ))}
        </select>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-sky-300" />
            Evidence Ledger ({evidence.length} records)
          </CardTitle>
          {selectedCaseId && (
            <Link
              href={`/cases/${selectedCaseId}`}
              className="font-mono text-xs text-sky-300 hover:underline"
            >
              Open full case workspace →
            </Link>
          )}
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] font-mono uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Field</th>
                <th className="px-4 py-3">Value</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Page</th>
                <th className="px-4 py-3">Confidence</th>
                <th className="px-4 py-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading evidence…
                  </td>
                </tr>
              ) : evidence.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No evidence records found for this case.
                  </td>
                </tr>
              ) : (
                evidence.map((ev) => (
                  <tr key={ev.id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#F4F4F0]">
                      {ev.field_name}
                      {ev.is_manual && (
                        <Badge variant="amber" className="ml-2">
                          MANUAL
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-sky-200">
                      {ev.currency
                        ? formatCurrency(ev.value_numeric || ev.value_raw, ev.currency)
                        : ev.value_raw}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="slate">{ev.evidence_class}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400">
                      {ev.source_page ? `p.${ev.source_page}` : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-200">
                      {Math.round(ev.extraction_confidence * 100)}%
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(ev.verification_status)}>
                        {ev.verification_status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
