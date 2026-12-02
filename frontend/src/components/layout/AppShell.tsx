"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  BookOpenCheck,
  Briefcase,
  FileSearch,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { DitherAvatar } from "@/components/dither-kit";
import { api, getStoredToken } from "@/lib/api";
import type { UserProfile } from "@/types/api";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/cases", label: "Cases", icon: Briefcase },
  { href: "/evidence", label: "Evidence", icon: FileSearch },
  { href: "/audit", label: "Audit Trail", icon: ShieldCheck },
  { href: "/outcomes", label: "Outcomes", icon: BookOpenCheck },
  { href: "/calibration", label: "Calibration", icon: BarChart3 },
  { href: "/policies", label: "Policies", icon: Scale },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadUser() {
      try {
        if (!getStoredToken()) {
          await api.login("analyst@trustchain.demo", "TrustChainDemo2026!");
        }
        const me = await api.me();
        if (active) setUser(me);
      } catch {
        try {
          await api.login("analyst@trustchain.demo", "TrustChainDemo2026!");
          const me = await api.me();
          if (active) setUser(me);
        } catch {
          // Backend unreachable; AppShell still renders so page-level error banners display cleanly
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadUser();
    return () => {
      active = false;
    };
  }, [pathname, router]);

  async function handleBackToSite() {
    router.push("/");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#06070B]">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <Activity className="h-4 w-4 animate-spin text-violet-400" />
          Verifying TrustChain session…
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#06070B] text-[#F4F4F0]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/[0.08] bg-[#090B11] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/[0.07] px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-400/35 bg-violet-500/15 text-violet-300">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <Link href="/" className="font-display text-sm font-semibold tracking-tight text-[#F4F4F0]">
              TrustChain AI
            </Link>
            <p className="font-mono text-[10px] text-slate-500">AUDIT WORKSPACE</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "border border-violet-400/30 bg-violet-500/15 text-violet-200"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-[#F4F4F0]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/[0.07] p-4">
          <div className="mb-3 flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-xs">
            <DitherAvatar name={user?.email || "trustchain"} size={34} className="rounded-lg shrink-0" />
            <div className="min-w-0">
              <p className="font-medium text-[#F4F4F0] truncate">{user?.full_name}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {user?.organization_name || "Organization"}
              </p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-sky-300">
                {user?.role}
              </p>
            </div>
          </div>
          <button
            onClick={handleBackToSite}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.08] hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Back to Overview
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-white/[0.07] bg-[#090B11]/85 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden cursor-pointer"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              SNH-AI-05 · Self-Auditing Decision Intelligence
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <Link href="/demo" className="text-sky-300 hover:underline font-medium">
              Public Demo
            </Link>
            <span className="hidden sm:inline text-white/15">|</span>
            <span className="hidden sm:inline font-mono text-slate-400">{user?.email}</span>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-white/[0.08] bg-[#0B0D14] px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
