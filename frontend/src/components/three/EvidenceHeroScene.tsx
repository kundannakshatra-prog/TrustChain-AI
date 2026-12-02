"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { DitherGradient } from "@/components/dither-kit";
import { Badge } from "@/components/ui/badge";
import type { EvidenceNodeInfo } from "./EvidenceCore3D";

const EvidenceCore3D = dynamic(() => import("./EvidenceCore3D"), {
  ssr: false,
  loading: () => <StaticFallbackVisual />,
});

function StaticFallbackVisual() {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#0A0C12]">
      <DitherGradient from="purple" to="transparent" direction="up" opacity={0.28} cell={4} />
      <div className="relative z-10 flex flex-col items-center gap-3 p-6 text-center">
        <div className="h-24 w-24 rounded-2xl border border-violet-400/40 bg-violet-500/15 flex items-center justify-center shadow-[0_0_40px_rgba(139,92,246,0.25)]">
          <div className="h-12 w-12 rotate-45 rounded-lg border border-sky-400/60 bg-sky-400/15" />
        </div>
        <p className="font-mono text-[11px] uppercase tracking-widest text-violet-300">
          EVIDENCE → POLICY → TRACE CORE
        </p>
        <p className="max-w-xs text-xs text-slate-400">
          6 grounded evidence vectors converging into deterministic policy verification.
        </p>
      </div>
    </div>
  );
}

function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

export function EvidenceHeroScene() {
  const router = useRouter();
  const [hovered, setHovered] = useState<EvidenceNodeInfo | null>(null);
  const [canRender3D, setCanRender3D] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isSmallMobile = window.innerWidth < 640;
    if (!reducedMotion && !isSmallMobile && detectWebGL()) {
      setCanRender3D(true);
    }
  }, []);

  const badgeTone =
    hovered?.status === "CONFLICT"
      ? "red"
      : hovered?.status === "INCOMPLETE"
        ? "amber"
        : hovered?.status === "POLICY"
          ? "cyan"
          : "teal";

  return (
    <div className="relative h-[420px] sm:h-[470px] w-full overflow-hidden rounded-2xl border border-white/[0.09] bg-[#090B11] shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
      {/* Dithered ambient backdrop */}
      <DitherGradient
        from="purple"
        to="transparent"
        direction="up"
        cell={4}
        opacity={0.22}
        className="pointer-events-none"
      />
      <div className="pointer-events-none absolute inset-0 tc-dither-bg opacity-35" />

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between border-b border-white/[0.06] bg-[#090B11]/60 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
            Evidence Intelligence Core · Interactive
          </span>
        </div>
        <span className="font-mono text-[10px] text-slate-500">
          {canRender3D ? "WEBGL · DRAG / HOVER NODES" : "REDUCED / STATIC MODE"}
        </span>
      </div>

      {/* 3D Canvas or Graceful Fallback */}
      <div className="h-full w-full pt-8">
        {canRender3D ? (
          <EvidenceCore3D
            onHoverNode={setHovered}
            onSelectNode={(node) => router.push(node.href)}
          />
        ) : (
          <StaticFallbackVisual />
        )}
      </div>

      {/* Bottom Interactive Telemetry HUD */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 rounded-xl tc-glass px-4 py-3">
        {hovered ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                {hovered.category}
              </p>
              <p className="text-sm font-semibold text-[#F4F4F0]">{hovered.label}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={badgeTone}>{hovered.status}</Badge>
              <span className="font-mono text-[10px] text-sky-300">Click to inspect →</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-violet-300">
                CASE TC-DEMO-2026-001 · LIVE TOPOLOGY
              </p>
              <p className="text-slate-300">
                Hover orbiting evidence nodes to inspect provenance & conflicts
              </p>
            </div>
            <Badge variant="amber">REVIEW_REQUIRED</Badge>
          </div>
        )}
      </div>
    </div>
  );
}
