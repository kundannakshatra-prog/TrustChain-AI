import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ArchitecturePage() {
  const layers = [
    {
      name: "1. Presentation & Workspace Layer (Next.js + TypeScript)",
      details:
        "Public presentation routes, authenticated enterprise workspace, React Flow evidence graph explorer, Recharts calibration analytics, and typed API client.",
    },
    {
      name: "2. API & Security Boundary (FastAPI + Pydantic v2)",
      details:
        "Organization-scoped JWT/cookie authentication with CSRF double-submit verification, sliding-window rate limiting, upload signature validation, and log redaction.",
    },
    {
      name: "3. AI Extraction Service (Google Gen AI SDK + Grounding Verifier)",
      details:
        "Treats uploaded document text strictly as untrusted data. Validates structured JSON output against Pydantic schemas and verifies verbatim snippets and page bounds.",
    },
    {
      name: "4. Deterministic Decision Intelligence (Python + Decimal + NetworkX)",
      details:
        "Conflict detector, policy-driven completeness engine, versioned immutable policy evaluator, 13-stage decision orchestrator, and canonical JSON trace builder.",
    },
    {
      name: "5. Persistence & Integrity Layer (PostgreSQL + Alembic + Hash Chain)",
      details:
        "16 normalized tables with UUID PKs, organization isolation, JSONB trace payloads, NUMERIC financial columns, local storage abstraction, and SHA-256 hash-linked audit events.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-3">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700">
          Modular Monolith Architecture
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          System Architecture & Service Boundaries
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Engineered as a clean modular monolith without unnecessary distributed complexity
          (no Kubernetes, Kafka, or microservice sprawl).
        </p>
      </div>

      <div className="space-y-4">
        {layers.map((l) => (
          <Card key={l.name}>
            <CardHeader>
              <CardTitle>{l.name}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-slate-600">{l.details}</CardContent>
          </Card>
        ))}
      </div>

      <div className="flex gap-3">
        <Link href="/how-it-works">
          <Button variant="primary">View 13-Stage Pipeline →</Button>
        </Link>
        <Link href="/demo">
          <Button variant="outline">Inspect Live Graph</Button>
        </Link>
      </div>
    </div>
  );
}
