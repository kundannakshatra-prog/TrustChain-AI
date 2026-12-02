import React from "react";
import Link from "next/link";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function ProblemPage() {
  const failures = [
    {
      title: "Unverified Extraction Treated as Truth",
      desc: "Standard LLM pipelines extract fields without page references, verbatim snippets, or grounding verification—allowing hallucinated numbers to enter downstream decisions.",
    },
    {
      title: "Silent Contradictions Across Documents",
      desc: "An applicant may declare ₹80,000 monthly income while bank inflows average ₹52,000. Without deterministic cross-source conflict detection, black-box models silently pick one figure.",
    },
    {
      title: "Uncalibrated Confidence Scores",
      desc: "Combining arbitrary heuristics into a single '94% confidence' number misleads reviewers when no labelled outcome dataset supports that probability.",
    },
    {
      title: "Irreproducible Policy Changes",
      desc: "When thresholds or prompts are modified in place, historical decisions can no longer be reproduced or defended during internal audit.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="space-y-3">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-red-700">
          Problem Statement · SNH-AI-05
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Why Enterprise AI Decisions Fail Audit Scrutiny
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          High-stakes operational workflows such as loan assessment require traceability from raw
          source documents to final review states. Generic LLM wrappers collapse extraction,
          conflict resolution, and policy judgment into an opaque prompt.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {failures.map((f) => (
          <Card key={f.title} className="border-red-200/70">
            <CardContent className="p-6 space-y-2">
              <ShieldAlert className="h-5 w-5 text-red-600" />
              <h2 className="text-base font-semibold text-slate-900">{f.title}</h2>
              <p className="text-xs leading-relaxed text-slate-600">{f.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-xl">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-950 leading-relaxed">
            TrustChain AI addresses these failure modes by enforcing strict separation between
            AI-assisted evidence extraction and deterministic policy execution.
          </p>
        </div>
        <Link href="/solution">
          <Button variant="primary">See the Solution →</Button>
        </Link>
      </div>
    </div>
  );
}
