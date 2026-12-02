import React from "react";
import Link from "next/link";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function SolutionPage() {
  const pillars = [
    {
      title: "Strict Fact Classification",
      desc: "Separates raw extracted claims, human-verified facts, manual entries, assumptions, policy checks, and human judgments.",
    },
    {
      title: "Zero Auto-Resolution of Conflicts",
      desc: "When sources disagree beyond field tolerances, TrustChain AI records every involved evidence ID and routes the case for human review with recorded rationale.",
    },
    {
      title: "Immutable Published Policies",
      desc: "Every decision run binds to a specific published policy version UUID and SHA-256 content hash, guaranteeing deterministic reproducibility.",
    },
    {
      title: "Honest Multi-Dimensional Uncertainty",
      desc: "Reports extraction confidence, evidence completeness, source reliability, conflict severity, and sample-size-gated calibration independently.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="space-y-3">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700">
          Solution Overview
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Self-Auditing Decision Architecture
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          TrustChain AI pairs Google Gemini structured extraction with deterministic Python engines
          so every decision is backed by verifiable provenance, explicit conflict handling, and an
          inspectable decision trace.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {pillars.map((p) => (
          <Card key={p.title} className="border-teal-200/70">
            <CardContent className="p-6 space-y-2">
              <CheckCircle2 className="h-5 w-5 text-teal-700" />
              <h2 className="text-base font-semibold text-slate-900">{p.title}</h2>
              <p className="text-xs leading-relaxed text-slate-600">{p.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="rounded-xl bg-[#0B1220] p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-teal-400" />
          <p className="text-sm text-slate-200">
            Inspect the live synthetic case with real conflict detection and hash-chain verification.
          </p>
        </div>
        <Link href="/demo">
          <Button variant="teal">Try Live Demo →</Button>
        </Link>
      </div>
    </div>
  );
}
