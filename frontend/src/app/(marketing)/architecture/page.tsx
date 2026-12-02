"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Cpu, Database, Layers, ShieldCheck } from "lucide-react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const NODES = [
  {
    id: "frontend",
    layer: "PRESENTATION & WORKSPACE",
    name: "Next.js 15 + React Flow + Dither Kit",
    module: "frontend/src/",
    inputs: "User actions, uploaded files, JWT / CSRF session",
    outputs: "Typed REST calls to /api/v1/*, interactive 3D & graph views",
    details:
      "Public presentation site with React Three Fiber 3D hero, plus authenticated multi-tenant workspace for cases, evidence, graphs, decision traces, audit logs, calibration, and policies.",
  },
  {
    id: "api",
    layer: "API & SECURITY BOUNDARY",
    name: "FastAPI + Pydantic v2",
    module: "backend/api/ + backend/security.py",
    inputs: "Authenticated HTTP requests (Bearer or HttpOnly cookie + CSRF)",
    outputs: "Validated responses scoped strictly to auth.organization_id",
    details:
      "Enforces Argon2 auth, rate limiting, CORS allowlist, request size limits, upload magic-byte verification, path traversal blocking, and sensitive log redaction.",
  },
  {
    id: "gemini",
    layer: "AI EXTRACTION PROVIDER",
    name: "Google Gen AI SDK (Gemini) + Grounding",
    module: "backend/ai/",
    inputs: "Delimited <UNTRUSTED_DOCUMENT_CONTENT> pages from PyMuPDF",
    outputs: "Strict ExtractedFactSchema claims verified against source pages",
    details:
      "Uses GEMINI_API_KEY & GEMINI_MODEL with retries, timeouts, and deterministic fallback. Never approves or rejects loans; hallucinated pages are cleared and flagged.",
  },
  {
    id: "evidence",
    layer: "EVIDENCE INTELLIGENCE",
    name: "Provenance, Conflict & Completeness Engines",
    module: "backend/evidence/",
    inputs: "Normalized Decimal evidence items + document SHA-256 hashes",
    outputs: "ProvenanceRecord, Conflict + ConflictEvidence, MissingRequirement",
    details:
      "Detects numerical income discrepancies, identity mismatches, stale dates, and missing/incomplete policy requirements without auto-resolving conflicts.",
  },
  {
    id: "policy",
    layer: "DETERMINISTIC DECISION CORE",
    name: "Immutable Policy Engine + 13-Stage Orchestrator",
    module: "backend/policy/ + backend/decisions/",
    inputs: "Validated evidence, conflicts, completeness, published PolicyVersion",
    outputs: "DecisionRun, canonical DecisionTrace JSON, NetworkX evidence DAG",
    details:
      "Evaluates published immutable policies deterministically, computes 5 independent uncertainty dimensions, and records a SHA-256 hash-linked audit event.",
  },
  {
    id: "storage",
    layer: "PERSISTENCE & FEEDBACK",
    name: "PostgreSQL (16 Tables) + Outcome Calibration",
    module: "backend/models/ + backend/feedback/ + backend/audit/",
    inputs: "Transactional ORM writes & observed outcomes",
    outputs: "Hash-chain verification, error attribution, sample-gated calibration",
    details:
      "UUID PKs, JSONB traces, NUMERIC financial columns, Alembic migrations, local storage abstraction, and sample-size-gated calibration safeguards.",
  },
];

export default function ArchitecturePage() {
  const [selectedId, setSelectedId] = useState(NODES[0].id);
  const selected = NODES.find((n) => n.id === selectedId) || NODES[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 space-y-10">
      <FadeIn>
        <div className="space-y-3 max-w-3xl">
          <Badge variant="cyan">MODULAR MONOLITH ARCHITECTURE</Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F0]">
            Interactive System Architecture
          </h1>
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            Select any layer in the TrustChain AI modular monolith to inspect its exact repository
            modules, inputs, outputs, and security boundaries.
          </p>
        </div>
      </FadeIn>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive Layer Stack */}
        <div className="lg:col-span-6 space-y-3">
          {NODES.map((node, idx) => {
            const active = node.id === selected.id;
            return (
              <button
                key={node.id}
                onClick={() => setSelectedId(node.id)}
                className={`w-full rounded-xl border p-4 text-left transition-all cursor-pointer ${
                  active
                    ? "border-violet-400/60 bg-violet-500/15 shadow-[0_0_24px_rgba(139,92,246,0.16)]"
                    : "border-white/[0.08] bg-[#0F121B] hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] tracking-wider text-sky-300">
                    0{idx + 1} · {node.layer}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">{node.module}</span>
                </div>
                <p className="mt-1 font-display text-sm font-semibold text-[#F4F4F0]">{node.name}</p>
              </button>
            );
          })}
        </div>

        {/* Selected Node Inspector */}
        <div className="lg:col-span-6">
          <Card className="h-full border-violet-400/25">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <p className="font-mono text-[10px] tracking-wider text-violet-300">
                  {selected.layer}
                </p>
                <CardTitle className="mt-1 text-lg">{selected.name}</CardTitle>
              </div>
              <Layers className="h-5 w-5 text-sky-300" />
            </CardHeader>
            <CardContent className="space-y-5 text-xs">
              <p className="text-sm leading-relaxed text-slate-300">{selected.details}</p>

              <div className="rounded-lg border border-white/[0.08] bg-[#080A10] p-3.5 space-y-1">
                <p className="font-mono text-[10px] uppercase text-slate-500">Code Location</p>
                <p className="font-mono text-violet-300">{selected.module}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-white/[0.08] bg-[#080A10] p-3.5 space-y-1">
                  <p className="font-mono text-[10px] uppercase text-sky-300 flex items-center gap-1">
                    <Cpu className="h-3 w-3" /> Inputs
                  </p>
                  <p className="text-slate-300">{selected.inputs}</p>
                </div>
                <div className="rounded-lg border border-white/[0.08] bg-[#080A10] p-3.5 space-y-1">
                  <p className="font-mono text-[10px] uppercase text-emerald-300 flex items-center gap-1">
                    <Database className="h-3 w-3" /> Outputs
                  </p>
                  <p className="text-slate-300">{selected.outputs}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Zero microservice sprawl · Pinned dependencies
                </span>
                <Link href="/how-it-works">
                  <Button variant="primary" size="sm">
                    Interactive Walkthrough <ArrowRight className="h-3.5 w-3.5" />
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
