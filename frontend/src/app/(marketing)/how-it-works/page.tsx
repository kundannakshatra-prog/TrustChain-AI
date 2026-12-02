"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { DitherButton } from "@/components/dither-kit";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WALKTHROUGH = [
  {
    step: 1,
    title: "Ingest Synthetic Loan Documents",
    badge: "SYNTHETIC FIXTURE · TC-DEMO-2026-001",
    input: "3 PDFs uploaded: application_declaration.pdf, bank_statement_q3.pdf, employment_letter.pdf",
    output: "Validated %PDF- signatures, safe filenames, and SHA-256 content digests persisted.",
    detail:
      "Each file is hashed before parsing. SHA-256 checks byte-level consistency against recorded digests without claiming external authenticity.",
  },
  {
    step: 2,
    title: "Extract Grounded Claims",
    badge: "AI EXTRACTION + GROUNDING",
    input: "Delimited <UNTRUSTED_DOCUMENT_CONTENT> pages parsed with PyMuPDF",
    output: "Declared income: ₹80,000 (p.1) · Bank avg credit: ₹52,000 (p.1) · Employer salary: ₹76,000 (p.1) · Employment verification: INCOMPLETE",
    detail:
      "Every extracted fact is validated against source page bounds and verbatim snippets; ungrounded claims are flagged UNVERIFIED.",
  },
  {
    step: 3,
    title: "Detect Cross-Source Conflicts",
    badge: "CONFLICT ENGINE · NO AUTO-RESOLUTION",
    input: "Monthly income claims: ₹80,000 vs ₹52,000 vs ₹76,000 (policy tolerance <= 10%)",
    output: "CRITICAL NUMERICAL_DISCREPANCY (35.00% variance) linking all 3 evidence_ids",
    detail:
      "TrustChain never guesses which income figure is true. It records all involved evidence IDs and awaits human review with rationale.",
  },
  {
    step: 4,
    title: "Identify Missing / Incomplete Requirements",
    badge: "COMPLETENESS ENGINE",
    input: "Policy required_evidence rules vs observed evidence items",
    output: "INCOMPLETE_EMPLOYMENT_VERIFICATION (status: INCOMPLETE)",
    detail:
      "Separates incomplete verification from missing files and contradictory declarations.",
  },
  {
    step: 5,
    title: "Evaluate Immutable Policy v1",
    badge: "DETERMINISTIC PYTHON",
    input: "Published PolicyVersion loan-assessment-standard v1 + Decimal thresholds",
    output: "Decision state: REVIEW_REQUIRED (MATERIAL_INCOME_CONFLICT, INCOMPLETE_EMPLOYMENT_VERIFICATION)",
    detail:
      "Gemini never approves or rejects loans. Deterministic Python rules produce reproducible workflow states and reason codes.",
  },
  {
    step: 6,
    title: "Generate Trace, Hash Chain & Outcome Feedback",
    badge: "AUDIT + CALIBRATION",
    input: "DecisionRun + canonical JSON serialization + simulated observed outcome",
    output: "SHA-256 trace_hash · Audit chain verified · Calibration status: INSUFFICIENT_DATA (1/30 samples)",
    detail:
      "Observed outcomes append without mutating the decision, attribute root causes, and withhold calibration curves until sample sizes support them.",
  },
];

export default function HowItWorksPage() {
  const [idx, setIdx] = useState(0);
  const current = WALKTHROUGH[idx];

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8 space-y-10">
      <FadeIn>
        <div className="space-y-3">
          <Badge variant="violet">INTERACTIVE WALKTHROUGH · SYNTHETIC LOAN CASE</Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F0]">
            Step-by-Step Decision Audit Walkthrough
          </h1>
          <p className="text-sm text-slate-400">
            Step through how TrustChain AI processes fictional applicant{" "}
            <span className="text-[#F4F4F0] font-medium">Aarav Kulkarni</span> (₹5,00,000 request)
            from raw PDFs to a verified decision trace.
          </p>
        </div>
      </FadeIn>

      {/* Step Selector Pills */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {WALKTHROUGH.map((item, i) => (
          <button
            key={item.step}
            onClick={() => setIdx(i)}
            className={`rounded-lg border px-3 py-2 text-left font-mono text-xs transition-all cursor-pointer ${
              i === idx
                ? "border-violet-400/60 bg-violet-500/20 text-violet-200"
                : i < idx
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                  : "border-white/10 bg-[#0F121B] text-slate-400 hover:border-white/25"
            }`}
          >
            <div className="flex items-center justify-between">
              <span>0{item.step}</span>
              {i < idx && <CheckCircle2 className="h-3 w-3" />}
            </div>
          </button>
        ))}
      </div>

      {/* Active Step Detail */}
      <Card className="border-violet-400/30">
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] text-violet-300">
              STEP 0{current.step} OF 0{WALKTHROUGH.length}
            </p>
            <CardTitle className="mt-1 text-xl">{current.title}</CardTitle>
          </div>
          <Badge variant="cyan">{current.badge}</Badge>
        </CardHeader>
        <CardContent className="space-y-5 text-xs">
          <p className="text-sm leading-relaxed text-slate-300">{current.detail}</p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-[#080A10] p-4 space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Input</p>
              <p className="font-mono text-slate-200 leading-relaxed">{current.input}</p>
            </div>
            <div className="rounded-xl border border-violet-400/25 bg-violet-500/[0.06] p-4 space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-violet-300">
                Observable Output
              </p>
              <p className="font-mono text-[#F4F4F0] leading-relaxed">{current.output}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
            <Button
              variant="outline"
              size="sm"
              disabled={idx === 0}
              onClick={() => setIdx((i) => Math.max(0, i - 1))}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Previous
            </Button>

            {idx < WALKTHROUGH.length - 1 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIdx((i) => Math.min(WALKTHROUGH.length - 1, i + 1))}
              >
                Next Stage <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Link href="/demo">
                <DitherButton
                  color="purple"
                  variant="gradient"
                  className="h-9 rounded-lg px-4 text-xs font-semibold text-white"
                >
                  Run Live Backend Demo →
                </DitherButton>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
