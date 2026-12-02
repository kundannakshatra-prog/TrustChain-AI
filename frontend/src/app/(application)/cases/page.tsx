"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { api } from "@/lib/api";
import type { CaseItem } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency, formatDateTime, statusBadgeVariant } from "@/lib/utils";

export default function CasesPage() {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refCode, setRefCode] = useState("");
  const [applicantName, setApplicantName] = useState("");
  const [loanPurpose, setLoanPurpose] = useState("Personal Loan");
  const [requestedAmount, setRequestedAmount] = useState("400000");
  const [submitting, setSubmitting] = useState(false);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listCases({
        search: search || undefined,
        status: statusFilter || undefined,
        page,
        page_size: 15,
      });
      setCases(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch cases");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createCase({
        reference_code: refCode || `TC-${Date.now().toString().slice(-6)}`,
        applicant_name: applicantName,
        loan_purpose: loanPurpose,
        requested_amount: Number(requestedAmount),
        currency: "INR",
      });
      setRefCode("");
      setApplicantName("");
      setShowCreate(false);
      await loadCases();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create case");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
            Assessment Cases
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Create cases, upload evidence documents, detect conflicts, and execute auditable decisions.
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowCreate(!showCreate)}>
          <Plus className="h-4 w-4" />
          New Case
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-400/35 bg-red-500/10 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create New Assessment Case</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Reference Code</label>
                <Input
                  placeholder="TC-2026-002"
                  value={refCode}
                  onChange={(e) => setRefCode(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Applicant Name</label>
                <Input
                  placeholder="Full legal name"
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Loan Purpose</label>
                <Input value={loanPurpose} onChange={(e) => setLoanPurpose(e.target.value)} required />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Requested Amount (INR)
                </label>
                <Input
                  type="number"
                  min={1000}
                  value={requestedAmount}
                  onChange={(e) => setRequestedAmount(e.target.value)}
                  required
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  {submitting ? "Creating…" : "Create Case"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <Input
            className="pl-9"
            placeholder="Search by applicant name or reference…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-white/12 bg-[#0A0C12] px-3 text-sm text-[#F4F4F0]"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="REVIEW_REQUIRED">REVIEW_REQUIRED</option>
          <option value="APPROVAL_ELIGIBLE">APPROVAL_ELIGIBLE</option>
          <option value="INSUFFICIENT_EVIDENCE">INSUFFICIENT_EVIDENCE</option>
          <option value="INELIGIBLE">INELIGIBLE</option>
        </select>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/[0.08] bg-white/[0.03] font-mono text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3">Reference</th>
                <th className="px-5 py-3">Applicant</th>
                <th className="px-5 py-3">Purpose</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-400">
                    Loading cases…
                  </td>
                </tr>
              ) : cases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-xs text-slate-400">
                    No cases match your current filter.
                  </td>
                </tr>
              ) : (
                cases.map((c) => (
                  <tr key={c.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#F4F4F0]">
                      {c.reference_code}
                      {c.is_demo && (
                        <Badge variant="slate" className="ml-2">
                          DEMO
                        </Badge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-medium text-[#F4F4F0]">{c.applicant_name}</td>
                    <td className="px-5 py-3.5 text-slate-400">{c.loan_purpose}</td>
                    <td className="px-5 py-3.5 font-mono text-slate-200">
                      {formatCurrency(c.requested_amount, c.currency)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={statusBadgeVariant(c.status)}>{c.status}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{formatDateTime(c.created_at)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/cases/${c.id}`}
                        className="font-mono text-xs font-semibold text-sky-300 hover:underline"
                      >
                        Open Workspace →
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-white/[0.07] px-5 py-3 text-xs text-slate-400">
          <span>
            Showing {cases.length} of {total} cases
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page * 15 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
