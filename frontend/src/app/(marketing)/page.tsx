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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const LIFECYCLE_STAGES = [
  { step: "01", title: "Document Ingestion", desc: "Validated PDF, CSV, and JSON uploads with SHA-256 content digests." },
  { step: "02", title: "Grounded Extraction", desc: "Gemini structured extraction with verbatim snippets and page bounds." },
  { step: "03", title: "Provenance Ledger", desc: "Every fact links to source document hash, page, and extractor version." },
  { step: "04", title: "Conflict Detection", desc: "Field-specific tolerances surface discrepancies without auto-picking truth." },
  { step: "05", title: "Completeness Analysis", desc: "Distinguishes missing evidence from invalid or contradictory evidence." },
  { step: "06", title: "Immutable Policy Engine", desc: "Deterministic Python evaluation against published versioned policies." },
  { step: "07", title: "Verifiable Trace & Audit", desc: "Machine-readable JSON decision trace + hash-linked audit event chain." },
  { step: "08", title: "Outcome & Calibration", desc: "Non-mutating outcome feedback, error attribution, and sample-gated calibration." },
];

const STACK = [
  { layer: "Frontend", items: "Next.js 15, TypeScript, Tailwind CSS, React Flow, Recharts, Zod" },
  { layer: "Backend API", items: "Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic" },
  { layer: "AI & Parsing", items: "Google Gen AI SDK (Gemini), PyMuPDF, pandas, NetworkX" },
  { layer: "Data & Security", items: "PostgreSQL (JSONB + NUMERIC), Argon2, JWT, SHA-256 Hash Chains" },
];

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="bg-[#0B1220] text-white border-b border-slate-800">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-medium text-teal-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                SNH-AI-05 · Self-Auditing AI Decision Engine
              </div>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl leading-[1.1]">
                Every AI-assisted decision,{" "}
                <span className="text-teal-400">proven from source to outcome.</span>
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-slate-300">
                TrustChain AI separates AI evidence extraction from deterministic policy governance.
                Gemini extracts grounded claims with page-level provenance while Python services detect
                contradictions, enforce immutable policies, generate verifiable traces, and measure
                uncertainty honestly.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link href="/demo">
                  <Button variant="teal" size="lg">
                    Explore Live Backend Demo
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-slate-700 bg-slate-900 text-white hover:bg-slate-800"
                  >
                    Open Audit Application
                  </Button>
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-4 text-[11px] font-mono text-slate-400">
                <div>NO DECISION WITHOUT EVIDENCE</div>
                <div>NO EVIDENCE WITHOUT PROVENANCE</div>
                <div>NO CONFIDENCE WITHOUT MEASUREMENT</div>
                <div>NO OUTCOME WITHOUT FEEDBACK</div>
              </div>
            </div>

            {/* Product Interface Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <p className="font-mono text-[11px] text-slate-400">CASE TC-DEMO-2026-001</p>
                    <p className="text-sm font-semibold text-white">Aarav Kulkarni · ₹5,00,000</p>
                  </div>
                  <Badge variant="amber">REVIEW_REQUIRED</Badge>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-slate-800/70 px-3 py-2">
                    <span className="text-slate-300">Declared Income (application.pdf p.1)</span>
                    <span className="font-mono font-semibold text-white">₹80,000</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-red-950/60 border border-red-800/50 px-3 py-2">
                    <span className="text-red-200">Bank Avg Credit (bank_q3.pdf p.1)</span>
                    <span className="font-mono font-semibold text-red-300">₹52,000 (-35%)</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-amber-950/50 border border-amber-800/50 px-3 py-2">
                    <span className="text-amber-200">Employment Verification</span>
                    <span className="font-mono font-semibold text-amber-300">INCOMPLETE</span>
                  </div>
                </div>

                <div className="rounded-lg border border-teal-500/30 bg-teal-950/30 p-3 text-[11px] text-teal-200 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-400" />
                    Audit Hash Chain Verified
                  </span>
                  <span className="font-mono text-teal-400">Policy v1 (Immutable)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-red-200/80">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-red-700 font-semibold text-sm">
                <ShieldAlert className="h-4 w-4" />
                The Problem with Black-Box AI Decisions
              </div>
              <h2 className="text-xl font-semibold text-slate-900">
                LLMs conflate extraction, reasoning, and authority
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                When an AI model directly outputs “Approved” or “Rejected”, organizations lose
                provenance, miss cross-document contradictions, receive uncalibrated confidence
                scores, and cannot reproduce why a decision occurred during an audit.
              </p>
              <Link href="/problem" className="inline-block text-xs font-semibold text-teal-700 hover:underline">
                Read problem analysis →
              </Link>
            </CardContent>
          </Card>

          <Card className="border-teal-200/80">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-teal-700 font-semibold text-sm">
                <ShieldCheck className="h-4 w-4" />
                The TrustChain AI Architecture
              </div>
              <h2 className="text-xl font-semibold text-slate-900">
                AI extracts evidence. Deterministic code governs decisions.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Gemini extracts structured facts strictly grounded to source pages and snippets.
                Deterministic Python engines perform Decimal arithmetic, conflict detection,
                completeness analysis, immutable policy evaluation, and hash-linked audit recording.
              </p>
              <Link href="/solution" className="inline-block text-xs font-semibold text-teal-700 hover:underline">
                Explore the solution →
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 8-Stage Lifecycle */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700">
              End-to-End Auditable Lifecycle
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              Eight deterministic, inspectable stages
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LIFECYCLE_STAGES.map((s) => (
              <div key={s.step} className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                <span className="font-mono text-xs font-semibold text-teal-700">STAGE {s.step}</span>
                <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust & Evidence Features */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: FileSearch,
              title: "Grounded Provenance",
              desc: "Every claim carries document SHA-256, page number, verbatim snippet, and extraction method. Hallucinated page references are automatically flagged.",
            },
            {
              icon: GitBranch,
              title: "Interactive Evidence Graph",
              desc: "NetworkX + React Flow lineage linking uploaded documents, extracted claims, conflicts, policy checks, and final decision runs.",
            },
            {
              icon: Scale,
              title: "Immutable Policy Versions",
              desc: "Draft policies are schema-validated and hashed on publication. Published versions cannot be silently mutated.",
            },
            {
              icon: Lock,
              title: "Hash-Linked Audit Trail",
              desc: "Canonical JSON serialization and sequential SHA-256 chaining detect post-hoc tampering across the organization audit log.",
            },
            {
              icon: AlertTriangle,
              title: "Multi-Dimensional Uncertainty",
              desc: "Reports extraction confidence, completeness, source reliability, conflict severity, and sample-gated calibration separately.",
            },
            {
              icon: Database,
              title: "Outcome Feedback Loop",
              desc: "Observed outcomes append alongside original decisions with 7 structured error attribution categories—never overwriting history.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title}>
                <CardContent className="p-5 space-y-2">
                  <Icon className="h-5 w-5 text-teal-700" />
                  <h3 className="text-sm font-semibold text-slate-900">{feat.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-600">{feat.desc}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Stack + Responsible AI */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Engineering Stack</h2>
            <p className="mt-1 text-sm text-slate-600">
              Modular monolith architecture with pinned dependencies and clear service boundaries.
            </p>
            <div className="mt-5 space-y-3">
              {STACK.map((s) => (
                <div key={s.layer} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <span className="font-semibold text-slate-900">{s.layer}: </span>
                  <span className="text-slate-600">{s.items}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-6 space-y-3">
            <h2 className="text-lg font-semibold text-amber-950">
              Limitations & Responsible AI Statement
            </h2>
            <ul className="space-y-2 text-xs leading-relaxed text-amber-950/90 list-disc pl-4">
              <li>
                TrustChain AI is an engineering demonstration for auditable decision pipelines, not a
                production credit-scoring engine or regulatory compliance certification.
              </li>
              <li>
                SHA-256 document hashes verify byte-level content consistency against previously
                recorded digests; they do not prove external source authenticity.
              </li>
              <li>
                Hash-linked audit events detect tampering within the local event log but do not alone
                constitute externally anchored immutability.
              </li>
              <li>
                Calibration metrics are strictly withheld when labelled outcome sample sizes fall below
                statistical thresholds.
              </li>
            </ul>
            <div className="pt-2">
              <Link href="/demo">
                <Button variant="primary">Launch Interactive Demo →</Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
