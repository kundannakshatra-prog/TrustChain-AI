"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileSearch,
  GitBranch,
  Lock,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { DitherButton, DitherGradient } from "@/components/dither-kit";
import { FadeIn, HoverLift } from "@/components/motion/MotionPrimitives";
import { EvidenceHeroScene } from "@/components/three/EvidenceHeroScene";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const WORKFLOW_STAGES = [
  { step: "01", title: "Document Ingestion", desc: "Validated PDF, CSV, and JSON uploads with SHA-256 content digests." },
  { step: "02", title: "Grounded Extraction", desc: "Gemini structured extraction with verbatim snippets and page bounds." },
  { step: "03", title: "Provenance Ledger", desc: "Every fact binds to document hash, page number, and extractor version." },
  { step: "04", title: "Conflict Detection", desc: "Field tolerances surface contradictions without auto-picking truth." },
  { step: "05", title: "Completeness Engine", desc: "Distinguishes missing evidence from invalid or contradictory claims." },
  { step: "06", title: "Immutable Policy", desc: "Deterministic Python evaluation against published versioned rules." },
  { step: "07", title: "Verifiable Trace", desc: "Machine-readable JSON trace + SHA-256 hash-linked audit sequence." },
  { step: "08", title: "Outcome Calibration", desc: "Non-mutating outcome feedback, error attribution, sample-gated metrics." },
];

const CAPABILITIES = [
  {
    icon: FileSearch,
    title: "Grounded Provenance",
    desc: "Every extracted claim carries document SHA-256, page number, and verbatim text snippet. Hallucinated page references are automatically cleared and flagged.",
  },
  {
    icon: GitBranch,
    title: "Evidence Lineage Graph",
    desc: "NetworkX + React Flow directed graph linking documents, extracted claims, conflicts, policy checks, and final decision runs.",
  },
  {
    icon: Scale,
    title: "Immutable Policy Versions",
    desc: "Schema-validated policy drafts become immutable upon publication with a canonical SHA-256 content hash referenced by every trace.",
  },
  {
    icon: Lock,
    title: "Hash-Linked Audit Log",
    desc: "Append-only canonical JSON events chained with SHA-256 digests so any post-hoc tampering immediately breaks chain verification.",
  },
  {
    icon: AlertTriangle,
    title: "Measured Uncertainty",
    desc: "Extraction confidence, completeness, source reliability, conflict severity, and calibration sample size are reported independently.",
  },
  {
    icon: Database,
    title: "Outcome Feedback Loop",
    desc: "Observed outcomes append alongside original decisions with 7 structured error attribution categories—never overwriting history.",
  },
];

const DECISION_STATES = [
  { state: "APPROVAL_ELIGIBLE", tone: "teal" as const },
  { state: "REVIEW_REQUIRED", tone: "amber" as const },
  { state: "INELIGIBLE", tone: "red" as const },
  { state: "INSUFFICIENT_EVIDENCE", tone: "red" as const },
  { state: "PROCESSING", tone: "cyan" as const },
  { state: "ERROR", tone: "slate" as const },
];

export default function LandingPage() {
  return (
    <div className="relative overflow-hidden">
      {/* 3D HERO SECTION */}
      <section className="relative border-b border-white/[0.08] tc-ambient-field">
        <div className="pointer-events-none absolute inset-0 tc-dither-bg opacity-30" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-violet-400/35 bg-violet-500/10 px-3 py-1 font-mono text-[11px] text-violet-200">
                <ShieldCheck className="h-3.5 w-3.5 text-violet-300" />
                SNH-AI-05 · SELF-AUDITING AI DECISION ENGINE
              </div>

              <h1 className="font-display text-4xl font-semibold tracking-tight text-[#F4F4F0] sm:text-5xl lg:text-[54px] leading-[1.06]">
                Every Decision.{" "}
                <span className="bg-gradient-to-r from-violet-300 via-sky-200 to-violet-200 bg-clip-text text-transparent">
                  Verified by Evidence.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-300">
                TrustChain AI separates AI evidence extraction from deterministic policy governance.
                Gemini extracts grounded claims with page-level provenance while deterministic Python
                services detect contradictions, enforce immutable policies, and emit verifiable
                decision traces.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href="/demo">
                  <DitherButton
                    color="purple"
                    variant="gradient"
                    bloom="low"
                    className="h-11 rounded-lg px-5 text-sm font-semibold text-white"
                  >
                    Explore Live Demo
                    <ArrowRight className="ml-1.5 inline h-4 w-4" />
                  </DitherButton>
                </Link>
                <Link href="/architecture">
                  <Button variant="outline" size="lg">
                    Explore Architecture
                  </Button>
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/[0.08] font-mono text-[10px] tracking-wider text-slate-400">
                <div>01 · NO DECISION WITHOUT EVIDENCE</div>
                <div>02 · NO EVIDENCE WITHOUT PROVENANCE</div>
                <div>03 · NO CONFIDENCE WITHOUT MEASUREMENT</div>
                <div>04 · NO OUTCOME WITHOUT FEEDBACK</div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <EvidenceHeroScene />
            </div>
          </div>
        </div>
      </section>

      {/* TRUST PROBLEM vs EVIDENCE-FIRST APPROACH */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <FadeIn>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-red-400/20">
              <CardContent className="p-7 space-y-3">
                <div className="flex items-center gap-2 font-mono text-xs text-red-300">
                  <ShieldAlert className="h-4 w-4" />
                  THE TRUST PROBLEM
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#F4F4F0]">
                  Why black-box AI decisions fail audit scrutiny
                </h2>
                <p className="text-sm leading-relaxed text-slate-400">
                  When an LLM directly outputs “Approved” or “Rejected”, organizations lose source
                  provenance, silently drop conflicting documents, display uncalibrated confidence
                  scores, and cannot reproduce decisions once prompts drift.
                </p>
                <Link
                  href="/problem"
                  className="inline-flex items-center gap-1 pt-1 font-mono text-xs text-sky-300 hover:underline"
                >
                  Inspect failure modes <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardContent>
            </Card>

            <Card className="border-violet-400/25">
              <CardContent className="p-7 space-y-3">
                <div className="flex items-center gap-2 font-mono text-xs text-violet-300">
                  <ShieldCheck className="h-4 w-4" />
                  EVIDENCE-FIRST ARCHITECTURE
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#F4F4F0]">
                  Gemini extracts claims. Deterministic code decides.
                </h2>
                <p className="text-sm leading-relaxed text-slate-400">
                  TrustChain treats uploaded documents as untrusted data, verifies every extracted
                  snippet against source pages, flags discrepancies for human review, and executes
                  versioned Decimal policy rules with full hash-chained traceability.
                </p>
                <Link
                  href="/solution"
                  className="inline-flex items-center gap-1 pt-1 font-mono text-xs text-violet-300 hover:underline"
                >
                  Explore 8-stage workflow <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardContent>
            </Card>
          </div>
        </FadeIn>
      </section>

      {/* ANIMATED 8-STAGE WORKFLOW */}
      <section className="relative border-y border-white/[0.08] bg-[#090B11] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <FadeIn>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-sky-300">
                  End-to-End Auditable Pipeline
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#F4F4F0]">
                  Eight deterministic, inspectable stages
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DECISION_STATES.map((ds) => (
                  <Badge key={ds.state} variant={ds.tone}>
                    {ds.state}
                  </Badge>
                ))}
              </div>
            </div>
          </FadeIn>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STAGES.map((s, idx) => (
              <FadeIn key={s.step} delay={idx * 0.04}>
                <HoverLift className="h-full">
                  <div className="h-full rounded-xl border border-white/[0.08] bg-[#0E111A] p-5 hover:border-violet-400/35 transition-colors">
                    <span className="font-mono text-[11px] font-semibold text-violet-300">
                      STAGE {s.step}
                    </span>
                    <h3 className="mt-2 font-display text-sm font-semibold text-[#F4F4F0]">
                      {s.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{s.desc}</p>
                  </div>
                </HoverLift>
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <FadeIn>
          <p className="font-mono text-xs uppercase tracking-widest text-violet-300">
            Platform Capabilities
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#F4F4F0]">
            Built for verifiable intelligence, not black-box chat
          </h2>
        </FadeIn>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <FadeIn key={cap.title} delay={idx * 0.05}>
                <HoverLift className="h-full">
                  <Card className="h-full hover:border-white/20 transition-colors">
                    <CardContent className="p-6 space-y-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-violet-400/25 bg-violet-500/10 text-violet-300">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#F4F4F0]">
                        {cap.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-400">{cap.desc}</p>
                    </CardContent>
                  </Card>
                </HoverLift>
              </FadeIn>
            );
          })}
        </div>
      </section>

      {/* EVIDENCE GRAPH, TRACE & OUTCOME PREVIEWS */}
      <section className="border-t border-white/[0.08] bg-[#090B11] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-6 lg:grid-cols-3">
          <Card>
            <CardContent className="p-6 space-y-3">
              <Badge variant="cyan">EVIDENCE GRAPH</Badge>
              <h3 className="font-display text-lg font-semibold text-[#F4F4F0]">
                Interactive Lineage DAG
              </h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Inspect every document, extracted fact, conflict edge, and policy check inside a
                React Flow canvas backed by NetworkX DAG verification.
              </p>
              <div className="rounded-lg border border-white/[0.08] bg-[#06070B] p-3 font-mono text-[11px] text-slate-300 space-y-1">
                <div>bank_statement_q3.pdf → ₹52,000</div>
                <div className="text-red-300">↳ CONFLICTS_IN → monthly_income (-35%)</div>
                <div className="text-amber-300">↳ TRIGGERS → REVIEW_REQUIRED</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-3">
              <Badge variant="violet">DECISION TRACE</Badge>
              <h3 className="font-display text-lg font-semibold text-[#F4F4F0]">
                Canonical Verifiable JSON
              </h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Observable operations and SHA-256 digests—never claiming to expose private LLM
                chain-of-thought.
              </p>
              <pre className="rounded-lg border border-white/[0.08] bg-[#06070B] p-3 font-mono text-[10px] text-sky-200 overflow-x-auto">
{`{
  "decision_state": "REVIEW_REQUIRED",
  "policy_version": "v1 (immutable)",
  "audit_chain_valid": true
}`}
              </pre>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-3">
              <Badge variant="amber">OUTCOME CALIBRATION</Badge>
              <h3 className="font-display text-lg font-semibold text-[#F4F4F0]">
                Sample-Size Safeguards
              </h3>
              <p className="text-xs leading-relaxed text-slate-400">
                Calibration curves are intentionally withheld below statistical thresholds so
                reviewers are never misled by tiny samples.
              </p>
              <div className="rounded-lg border border-amber-400/25 bg-amber-400/[0.06] p-3 text-[11px] text-amber-200">
                <CheckCircle2 className="mb-1 h-4 w-4 text-amber-300" />
                Reports sample size, error attribution, and limitation notices transparently.
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* RESPONSIBLE AI + FINAL CTA */}
      <section className="relative overflow-hidden border-t border-white/[0.08] py-20">
        <DitherGradient
          from="blue"
          to="transparent"
          direction="up"
          cell={4}
          opacity={0.14}
          className="pointer-events-none"
        />
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <Badge variant="amber">LIMITATIONS & RESPONSIBLE AI STATEMENT</Badge>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#F4F4F0]">
            Inspect the live backend-powered demonstration
          </h2>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-400">
            TrustChain AI is an engineering demonstration platform for auditable decision workflows—not
            a production credit-scoring service or regulatory certification. Every metric in the
            live demo comes directly from the FastAPI backend and deterministic engines.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/demo">
              <DitherButton
                color="purple"
                variant="gradient"
                bloom="low"
                className="h-11 rounded-lg px-6 text-sm font-semibold text-white"
              >
                Launch Live Demo →
              </DitherButton>
            </Link>
            <Link href="/dashboard">
              <Button variant="outline" size="lg">
                Open Authenticated Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
