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
      if (!getStoredToken()) {
        router.replace(`/login?next=${encodeURIComponent(pathname || "/dashboard")}`);
        return;
      }
      try {
        const me = await api.me();
        if (active) setUser(me);
      } catch {
        router.replace(`/login?next=${encodeURIComponent(pathname || "/dashboard")}`);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadUser();
    return () => {
      active = false;
    };
  }, [pathname, router]);

  async function handleLogout() {
    await api.logout();
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Activity className="h-4 w-4 animate-spin text-teal-700" />
          Verifying TrustChain session…
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[#0B1220] text-slate-200 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600/20 text-teal-400 ring-1 ring-teal-500/30">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <Link href="/" className="text-sm font-semibold tracking-tight text-white">
              TrustChain AI
            </Link>
            <p className="text-[11px] text-slate-400">Decision Audit Engine</p>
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
                    ? "bg-teal-600/20 text-teal-300 ring-1 ring-teal-500/30"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3 rounded-lg bg-slate-900/90 p-3 text-xs">
            <p className="font-medium text-white truncate">{user?.full_name}</p>
            <p className="text-slate-400 truncate">{user?.organization_name || "Organization"}</p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-teal-400">
              {user?.role}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              SNH-AI-05 · Enterprise Decision Auditing Workspace
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <Link href="/demo" className="text-teal-700 hover:underline font-medium">
              Public Demo
            </Link>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span className="hidden sm:inline font-mono text-slate-500">{user?.email}</span>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-slate-200 bg-[#0B1220] px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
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
