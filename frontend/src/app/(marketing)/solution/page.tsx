"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { DitherButton } from "@/components/dither-kit";
import { FadeIn, HoverLift } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const FLOW_STEPS = [
  {
    num: "01",
    title: "Document Ingestion",
    owner: "Deterministic Python",
    desc: "Validates PDF/CSV/JSON signatures, sanitizes filenames, computes SHA-256 digests, and stores files safely.",
  },
  {
    num: "02",
    title: "Evidence Extraction",
    owner: "Gemini AI + Schema",
    desc: "Extracts structured claims from untrusted document text with page numbers and verbatim snippets.",
  },
  {
    num: "03",
    title: "Provenance Tracking",
    owner: "Provenance Engine",
    desc: "Links each claim to document hash, extractor version, transformation history, and verification state.",
  },
  {
    num: "04",
    title: "Conflict Detection",
    owner: "Decimal Comparator",
    desc: "Detects cross-source discrepancies (income, identity, employment, stale dates) without auto-picking truth.",
  },
  {
    num: "05",
    title: "Missing Information",
    owner: "Completeness Engine",
    desc: "Evaluates required evidence rules and separates missing vs. incomplete vs. contradictory evidence.",
  },
  {
    num: "06",
    title: "Policy Evaluation",
    owner: "Immutable Policy vN",
    desc: "Executes versioned deterministic rules to produce explicit workflow states and reason codes.",
  },
  {
    num: "07",
    title: "Decision Trace",
    owner: "Trace + Audit Chain",
    desc: "Persists machine-readable JSON trace + SHA-256 hash-linked audit event sequence.",
  },
  {
    num: "08",
    title: "Outcome Feedback",
    owner: "Calibration Engine",
    desc: "Appends observed outcomes, attributes errors across 7 categories, and gates calibration by sample size.",
  },
];

export default function SolutionPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <FadeIn>
        <div className="space-y-3 max-w-3xl">
          <Badge variant="violet">THE TRUSTCHAIN SOLUTION</Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F0]">
            From Untrusted Documents to Verifiable Decisions
          </h1>
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            Every stage has a strict boundary: AI handles extraction and structured interpretation,
            while deterministic Python services own calculations, conflict handling, policy
            evaluation, and cryptographic integrity checks.
          </p>
        </div>
      </FadeIn>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {FLOW_STEPS.map((step, idx) => (
          <FadeIn key={step.num} delay={idx * 0.05}>
            <HoverLift className="h-full">
              <Card className="h-full hover:border-violet-400/40 transition-colors">
                <CardContent className="p-5 flex flex-col justify-between h-full space-y-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-violet-300">
                        {step.num}
                      </span>
                      <Badge variant={step.num === "02" ? "cyan" : "slate"}>{step.owner}</Badge>
                    </div>
                    <h2 className="font-display text-base font-semibold text-[#F4F4F0]">
                      {step.title}
                    </h2>
                    <p className="text-xs leading-relaxed text-slate-400">{step.desc}</p>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px] text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Auditable & Logged
                  </div>
                </CardContent>
              </Card>
            </HoverLift>
          </FadeIn>
        ))}
      </div>

      <Card className="border-violet-400/30">
        <CardContent className="p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-violet-300 shrink-0" />
            <p className="text-sm text-slate-200">
              See all eight stages running live against real backend services in the demonstration.
            </p>
          </div>
          <Link href="/demo">
            <DitherButton color="purple" variant="gradient" className="h-10 rounded-lg px-5 text-xs font-semibold text-white">
              Launch Live Demo <ArrowRight className="ml-1 inline h-3.5 w-3.5" />
            </DitherButton>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
