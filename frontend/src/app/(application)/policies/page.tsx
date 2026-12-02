"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Lock, Plus, Scale } from "lucide-react";
import { api } from "@/lib/api";
import type { PolicyItem } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTime, shortHash, statusBadgeVariant } from "@/lib/utils";

export default function PoliciesPage() {
  const [policies, setPolicies] = useState<PolicyItem[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [policyKey, setPolicyKey] = useState("loan-assessment-standard");
  const [name, setName] = useState("Loan Assessment Policy (Strict Income Tolerance)");
  const [minIncome, setMinIncome] = useState("35000");
  const [maxDti, setMaxDti] = useState("0.45");
  const [incomeTol, setIncomeTol] = useState("8");
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadPolicies = useCallback(async () => {
    try {
      const rows = await api.listPolicies();
      setPolicies(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load policies");
    }
  }, []);

  useEffect(() => {
    loadPolicies();
  }, [loadPolicies]);

  async function handleCreateDraft(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusyId("create");
    try {
      await api.createPolicy({
        policy_key: policyKey,
        name,
        description: "Versioned deterministic policy draft created in Governance UI.",
        rules_json: {
          schema_version: "1.0",
          domain: "loan_application_assessment",
          thresholds: {
            min_monthly_income: Number(minIncome),
            max_debt_to_income_ratio: Number(maxDti),
            max_loan_to_annual_income_ratio: 4.0,
            monthly_income_conflict_tolerance_pct: Number(incomeTol),
            stale_evidence_days: 90,
            missing_employment_action: "REVIEW_REQUIRED",
          },
        },
      });
      setShowCreate(false);
      await loadPolicies();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create policy draft");
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublish(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await api.publishPolicy(id);
      await loadPolicies();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish policy");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F4F4F0]">
            Versioned Policy Governance
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Create schema-validated policy drafts and publish immutable versions referenced by every
            decision trace.
          </p>
        </div>
        <Button variant="primary" onClick={() => setShowCreate(!showCreate)}>
          <Plus className="h-4 w-4" />
          New Policy Draft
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
            <CardTitle>Create New Policy Version Draft</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateDraft} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              <div>
                <label className="block font-medium text-slate-300 mb-1">Policy Key</label>
                <Input value={policyKey} onChange={(e) => setPolicyKey(e.target.value)} required />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-300 mb-1">Policy Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Min Monthly Income (INR)</label>
                <Input type="number" value={minIncome} onChange={(e) => setMinIncome(e.target.value)} required />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">Max DTI Ratio (0.1 - 1.0)</label>
                <Input
                  type="number"
                  step="0.05"
                  value={maxDti}
                  onChange={(e) => setMaxDti(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  Income Conflict Tolerance (%)
                </label>
                <Input type="number" value={incomeTol} onChange={(e) => setIncomeTol(e.target.value)} required />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={busyId === "create"}>
                  Create Draft
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4">
        {policies.map((p) => {
          const thresholds = (p.rules_json?.thresholds || {}) as Record<string, unknown>;
          return (
            <Card key={p.id}>
              <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Scale className="h-4 w-4 text-violet-300" />
                  <div>
                    <CardTitle>
                      {p.name}{" "}
                      <span className="font-mono text-xs text-slate-400">
                        ({p.policy_key} v{p.version_number})
                      </span>
                    </CardTitle>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      Content SHA-256: {shortHash(p.content_hash, 20)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {p.is_default && <Badge variant="violet">DEFAULT</Badge>}
                  <Badge variant={statusBadgeVariant(p.status)}>
                    {p.status === "PUBLISHED" ? (
                      <>
                        <Lock className="h-3 w-3" /> IMMUTABLE PUBLISHED
                      </>
                    ) : (
                      p.status
                    )}
                  </Badge>
                  {p.status === "DRAFT" && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => handlePublish(p.id)}
                      disabled={busyId === p.id}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Publish Immutable Version
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-lg border border-white/[0.07] bg-[#0A0C12] p-3">
                  <p className="text-slate-400">Min Monthly Income</p>
                  <p className="mt-0.5 font-mono font-semibold text-[#F4F4F0]">
                    ₹{String(thresholds.min_monthly_income ?? "—")}
                  </p>
                </div>
                <div className="rounded-lg border border-white/[0.07] bg-[#0A0C12] p-3">
                  <p className="text-slate-400">Max DTI Ratio</p>
                  <p className="mt-0.5 font-mono font-semibold text-[#F4F4F0]">
                    {String(thresholds.max_debt_to_income_ratio ?? "—")}
                  </p>
                </div>
                <div className="rounded-lg border border-white/[0.07] bg-[#0A0C12] p-3">
                  <p className="text-slate-400">Income Conflict Tolerance</p>
                  <p className="mt-0.5 font-mono font-semibold text-sky-300">
                    {String(thresholds.monthly_income_conflict_tolerance_pct ?? "—")}%
                  </p>
                </div>
                <div className="rounded-lg border border-white/[0.07] bg-[#0A0C12] p-3">
                  <p className="text-slate-400">Published At</p>
                  <p className="mt-0.5 font-mono text-slate-300">{formatDateTime(p.published_at)}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
