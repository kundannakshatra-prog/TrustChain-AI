import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const PIPELINE = [
  "Load organization-scoped case record",
  "Load all extracted and manual evidence items",
  "Validate evidence structure, numeric bounds, and grounding",
  "Retrieve SHA-256 provenance records and document hashes",
  "Execute conflict detection with field-specific tolerances",
  "Evaluate policy-configured required evidence completeness",
  "Load immutable published policy version and content hash",
  "Run deterministic policy rules using Decimal arithmetic",
  "Compute 5 independent uncertainty dimensions",
  "Determine workflow decision state and reason codes",
  "Generate canonical machine-readable decision trace + SHA-256 hash",
  "Append hash-linked audit event to the organization chain",
  "Persist decision run and trace atomically",
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-3">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700">
          Deterministic Execution
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          The 13-Stage Decision Pipeline
        </h1>
        <p className="text-sm text-slate-600">
          Every decision run executes the exact same 13-stage Python orchestrator in{" "}
          <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-xs">
            backend/decisions/orchestrator.py
          </code>
          .
        </p>
      </div>

      <ol className="space-y-3">
        {PIPELINE.map((step, idx) => (
          <li
            key={step}
            className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 font-mono text-xs font-semibold text-teal-400">
              {String(idx + 1).padStart(2, "0")}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <Link href="/demo">
        <Button variant="teal">Watch Pipeline Results in Live Demo →</Button>
      </Link>
    </div>
  );
}
