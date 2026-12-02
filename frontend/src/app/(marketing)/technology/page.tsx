import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function TechnologyPage() {
  const groups = [
    {
      title: "Frontend Stack",
      items: [
        "Next.js 15 App Router + TypeScript strict mode",
        "Tailwind CSS v4 + custom enterprise design tokens",
        "React Flow (@xyflow/react) for interactive evidence lineage graphs",
        "Recharts for calibration and error attribution charts",
        "React Hook Form + Zod schema validation",
      ],
    },
    {
      title: "Backend & Data Stack",
      items: [
        "Python 3.12 + FastAPI + Pydantic v2",
        "SQLAlchemy 2.0 + Alembic migrations",
        "PostgreSQL 16 (UUID PKs, JSONB traces, NUMERIC financial types)",
        "PyMuPDF (PDF page parsing), pandas (CSV validation), NetworkX (DAG graph)",
        "Google Gen AI SDK (google-genai) with deterministic fallback extractor",
      ],
    },
    {
      title: "Security & Verification",
      items: [
        "Argon2 password hashing (argon2-cffi)",
        "JWT + HttpOnly cookies + CSRF double-submit check",
        "MIME & file-signature magic-byte upload verification",
        "Path traversal blocking & safe filename sanitization",
        "Canonical JSON SHA-256 audit hash chaining & sensitive log redaction",
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-3">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700">
          Technology & Security
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Pinned, Auditable Engineering Stack
        </h1>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {groups.map((g) => (
          <Card key={g.title}>
            <CardHeader>
              <CardTitle>{g.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-xs text-slate-600 list-disc pl-4">
                {g.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
