"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/problem", label: "Problem" },
  { href: "/solution", label: "Solution" },
  { href: "/architecture", label: "Architecture" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/technology", label: "Technology" },
  { href: "/demo", label: "Live Demo" },
];

export function MarketingHeader() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0B1220]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600/20 text-teal-400 ring-1 ring-teal-500/30">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold tracking-tight text-white">TrustChain AI</span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "text-sm font-medium transition-colors",
                pathname === l.href ? "text-teal-400" : "text-slate-300 hover:text-white"
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-sm font-medium text-slate-300 hover:text-white transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-500 transition-colors"
          >
            Open App
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-teal-700" />
              <span className="font-semibold text-slate-900">TrustChain AI</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Self-Auditing AI Decision Engine (SNH-AI-05). Built around verifiable provenance,
              deterministic policy governance, and measured uncertainty.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Platform</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-teal-700">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Responsible AI & Scope Disclosure
            </h4>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              TrustChain AI is an engineering demonstration platform for auditable decision workflows.
              It is not a production credit-scoring model, lending advisor, or regulatory compliance
              certification. Hash-chaining detects local log tampering and does not alone establish
              external cryptographic anchoring.
            </p>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-500">
          TrustChain AI · Independent Engineering Build · No decision without evidence.
        </div>
      </div>
    </footer>
  );
}
