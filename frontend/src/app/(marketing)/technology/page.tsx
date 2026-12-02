import React from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function TechnologyPage() {
  const groups = [
    {
      title: "Frontend, 3D & Dither Graphics",
      badge: "NEXT.JS 15 · REACT 19",
      items: [
        "Next.js 15.5 (App Router) + strict TypeScript",
        "Tailwind CSS v4 + Space Grotesk, Inter, JetBrains Mono",
        "Three.js + React Three Fiber + Drei (interactive 3D hero with graceful WebGL fallback)",
        "Tripwire Dither Kit (ordered Bayer dither charts, gradients, avatars, buttons)",
        "React Flow (@xyflow/react) for interactive evidence lineage DAGs",
        "Framer Motion (prefers-reduced-motion aware) + React Hook Form + Zod",
      ],
    },
    {
      title: "Backend & Data Persistence",
      badge: "PYTHON 3.12 · FASTAPI",
      items: [
        "FastAPI + Pydantic v2 strict request/response contracts",
        "SQLAlchemy 2.0 + Alembic migrations across 16 normalized tables",
        "PostgreSQL 16 (UUID PKs, JSONB traces, NUMERIC financial columns) + SQLite local fallback",
        "PyMuPDF (PDF page text extraction), pandas (CSV validation), NetworkX (DAG graph)",
        "Google Gen AI SDK (google-genai) with GeminiProvider + DeterministicFallbackProvider",
      ],
    },
    {
      title: "Security & Verification",
      badge: "TESTED CONTROLS",
      items: [
        "Argon2 password hashing (argon2-cffi) + JWT & HttpOnly cookie auth",
        "Double-submit CSRF protection on cookie-authenticated mutations",
        "Organization-level tenant isolation on every database query",
        "File size, MIME, magic-byte signature validation & path traversal blocking",
        "Canonical JSON SHA-256 audit hash chaining & sensitive log redaction",
        "Automated verification via pytest (20 passing) and Vitest (4 passing)",
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 space-y-10">
      <FadeIn>
        <div className="space-y-3 max-w-3xl">
          <Badge variant="cyan">VERIFIED IMPLEMENTATION STACK</Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F4F0]">
            Technology & Engineering Foundation
          </h1>
          <p className="text-sm text-slate-400">
            Every technology listed below is actively installed and executed in this repository. No
            unimplemented infrastructure is claimed.
          </p>
        </div>
      </FadeIn>

      <div className="grid gap-6 lg:grid-cols-3">
        {groups.map((g, idx) => (
          <FadeIn key={g.title} delay={idx * 0.06}>
            <Card className="h-full">
              <CardHeader className="space-y-2">
                <Badge variant="violet">{g.badge}</Badge>
                <CardTitle className="text-base">{g.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2.5 text-xs leading-relaxed text-slate-300 list-disc pl-4">
                  {g.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </FadeIn>
        ))}
      </div>
    </div>
  );
}
