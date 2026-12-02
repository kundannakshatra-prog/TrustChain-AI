"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, ShieldCheck, X } from "lucide-react";
import { DitherGradient } from "@/components/dither-kit";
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
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#06070B]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-400/35 bg-violet-500/15 text-violet-300 shadow-[0_0_16px_rgba(139,92,246,0.22)]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <span className="font-display text-base font-semibold tracking-tight text-[#F4F4F0]">
              TrustChain AI
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "text-sm font-medium transition-colors",
                pathname === l.href ? "text-violet-300" : "text-slate-400 hover:text-[#F4F4F0]"
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-violet-500 transition-colors shadow-[0_0_20px_rgba(139,92,246,0.25)]"
          >
            Open App
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <button
            onClick={() => setOpen(!open)}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/10 md:hidden cursor-pointer"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-white/[0.08] bg-[#0B0D14] px-4 py-3 md:hidden">
          <div className="grid grid-cols-2 gap-2">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.06]"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.08] bg-[#06070B]">
      <DitherGradient
        from="purple"
        to="transparent"
        direction="up"
        cell={4}
        opacity={0.14}
        className="pointer-events-none"
      />
      <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-violet-400" />
              <span className="font-display font-semibold text-[#F4F4F0]">TrustChain AI</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Every Decision. Verified by Evidence. Built around grounded extraction, deterministic
              policy governance, verifiable traces, and measured uncertainty.
            </p>
          </div>
          <div>
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-violet-300 transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Responsible AI & Scope Disclosure
            </h4>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              TrustChain AI is an engineering demonstration platform for auditable decision workflows.
              It is not a production credit-scoring model, lending advisor, or regulatory compliance
              certification. Human review remains required.
            </p>
          </div>
        </div>
        <div className="mt-8 border-t border-white/[0.07] pt-6 font-mono text-[11px] text-slate-500">
          TrustChain AI · SNH-AI-05 · No decision without evidence.
        </div>
      </div>
    </footer>
  );
}
