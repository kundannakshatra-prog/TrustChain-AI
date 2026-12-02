"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, ShieldAlert } from "lucide-react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const FAILURE_MODES = [
  {
    id: "unverified",
    tag: "01 · UNVERIFIED EXTRACTION",
    title: "Unverified information treated as fact",
    summary: "LLMs extract figures without page bounds or verbatim source text.",
    consequence:
      "Hallucinated numbers enter downstream credit or underwriting calculations with zero way to trace which page produced them.",
    mitigation:
      "TrustChain runs verify_grounding() on every extracted claim, clearing out-of-range page numbers and flagging ungrounded text as UNVERIFIED.",
  },
  {
    id: "missing",
    tag: "02 · MISSING EVIDENCE",
    title: "Incomplete records silently ignored",
    summary: "Missing verification documents look identical to negative values in naive prompts.",
    consequence:
      "Cases with incomplete employment verification are processed as if complete, creating hidden operational risk.",
    mitigation:
      "Policy-driven completeness checks distinguish MISSING, INCOMPLETE, INVALID, and CONTRADICTORY evidence explicitly.",
  },
  {
    id: "conflicts",
    tag: "03 · CONFLICTING DOCUMENTS",
    title: "Cross-source contradictions auto-resolved silently",
    summary: "Applicant declares ₹80,000/mo while bank credits average ₹52,000/mo (-35%).",
    consequence:
      "Black-box models silently pick one number without recording the discrepancy or notifying a human reviewer.",
    mitigation:
      "Field-specific Decimal tolerances detect discrepancies, link every involved evidence_id, and route to REVIEW_REQUIRED.",
  },
  {
    id: "untraceable",
    tag: "04 · UNTRACEABLE DECISIONS",
    title: "Prompt drift destroys reproducibility",
    summary: "Editing a prompt or threshold in place erases why past decisions occurred.",
    consequence:
      "Auditors cannot verify which policy rules applied or prove the decision log was not altered retroactively.",
    mitigation:
      "Published policies are immutable with SHA-256 content hashes, paired with canonical JSON decision traces and hash-linked audit events.",
  },
  {
    id: "unmeasured",
    tag: "05 · UNMEASURED RELIABILITY",
    title: "Uncalibrated confidence scores",
    summary: "Synthetic '94% confidence' scores without outcome feedback mislead reviewers.",
    consequence:
      "Teams over-trust automated outputs when sample sizes are too small to support statistical probability claims.",
    mitigation:
      "TrustChain separates 5 uncertainty dimensions and withholds reliability curves below statistical sample thresholds.",
  },
];

export default function ProblemPage() {
  const [activeId, setActiveId] = useState(FAILURE_MODES[0].id);
  const active = FAILURE_MODES.find((f) => f.id === activeId) || FAILURE_MODES[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
      <FadeIn>
        <div className="space-y-3 max-w-3xl">
          <Badge variant="red">PROBLEM STATEMENT · SNH-AI-05</Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F0]">
            Why Enterprise AI Decisions Fail Audit Scrutiny
          </h1>
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            Explore the five structural failure modes of conventional AI decision wrappers. Select
            any failure mode below to inspect its operational consequence and TrustChain mitigation.
          </p>
        </div>
      </FadeIn>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-2.5">
          {FAILURE_MODES.map((mode) => {
            const selected = mode.id === active.id;
            return (
              <button
                key={mode.id}
                onClick={() => setActiveId(mode.id)}
                className={`w-full rounded-xl border p-4 text-left transition-all cursor-pointer ${
                  selected
                    ? "border-red-400/50 bg-red-500/10"
                    : "border-white/[0.08] bg-[#0F121B] hover:border-white/20"
                }`}
              >
                <p className="font-mono text-[10px] tracking-wider text-red-300">{mode.tag}</p>
                <p className="mt-1 font-display text-sm font-semibold text-[#F4F4F0]">{mode.title}</p>
                <p className="mt-1 text-xs text-slate-400">{mode.summary}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7">
          <Card className="h-full border-white/12">
            <CardContent className="p-7 space-y-6">
              <div className="flex items-center gap-2 text-red-300 font-mono text-xs">
                <ShieldAlert className="h-4 w-4" />
                {active.tag}
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#F4F4F0]">{active.title}</h2>

              <div className="rounded-xl border border-red-400/25 bg-red-500/[0.06] p-4 space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-red-300">
                  Audit Failure Consequence
                </p>
                <p className="text-sm leading-relaxed text-slate-200">{active.consequence}</p>
              </div>

              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4 space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                  TrustChain Architectural Control
                </p>
                <p className="text-sm leading-relaxed text-slate-200">{active.mitigation}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                <span className="flex items-center gap-2 text-xs text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  Observed directly in our live loan demonstration
                </span>
                <Link href="/solution">
                  <Button variant="primary" size="sm">
                    See the Solution <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
