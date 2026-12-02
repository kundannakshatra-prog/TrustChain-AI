"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import type { AnalyticsOverview, UserProfile } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);

  useEffect(() => {
    Promise.all([api.me(), api.analyticsOverview()]).then(([u, o]) => {
      setUser(u);
      setOverview(o);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Workspace Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Organization isolation, AI provider status, and security posture.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Organization & Identity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Organization</span>
              <span className="font-semibold text-slate-900">{user?.organization_name || "—"}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Organization ID</span>
              <span className="font-mono text-slate-700">{user?.organization_id || "—"}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Signed-in User</span>
              <span className="font-medium text-slate-900">{user?.email || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Role</span>
              <Badge variant="navy">{user?.role || "—"}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              AI Provider & Security Controls
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Gemini API Key Configured</span>
              <Badge variant={overview?.system_status.gemini_configured ? "teal" : "amber"}>
                {overview?.system_status.gemini_configured ? "CONFIGURED" : "FALLBACK MODE"}
              </Badge>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Configured Gemini Model</span>
              <span className="font-mono text-slate-800">{overview?.system_status.gemini_model || "—"}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-500">Provider Mode</span>
              <span className="font-mono text-slate-800">{overview?.system_status.ai_provider_mode || "—"}</span>
            </div>
            <p className="rounded bg-slate-50 p-3 text-slate-600">
              API keys are strictly server-side via environment variables (`GEMINI_API_KEY`) and are never
              exposed to browser bundles. Uploaded document text is treated as untrusted data.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
