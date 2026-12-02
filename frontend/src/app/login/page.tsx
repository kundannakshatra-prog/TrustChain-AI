"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginFormValues) {
    setErrorMsg(null);
    try {
      await api.login(values.email, values.password);
      router.push("/dashboard");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Unable to reach TrustChain API. Ensure the backend server is running.");
      }
    }
  }

  function fillDemoCredentials() {
    setValue("email", "analyst@trustchain.demo");
    setValue("password", "TrustChainDemo2026!");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B1220] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600/20 text-teal-400 ring-1 ring-teal-500/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-white">TrustChain AI</span>
          </Link>
          <p className="mt-2 text-sm text-slate-400">
            Sign in to the Decision Auditing & Governance Workspace
          </p>
        </div>

        <Card className="border-slate-800 bg-white">
          <CardContent className="p-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {errorMsg && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-xs font-medium text-slate-700 mb-1">
                  Work Email
                </label>
                <Input id="email" type="email" placeholder="analyst@trustchain.demo" {...register("email")} />
                {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-medium text-slate-700 mb-1">
                  Password
                </label>
                <Input id="password" type="password" placeholder="••••••••" {...register("password")} />
                {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
              </div>

              <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Authenticating…" : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800">Seeded Demo Account</span>
                <button
                  type="button"
                  onClick={fillDemoCredentials}
                  className="font-medium text-teal-700 hover:underline cursor-pointer"
                >
                  Autofill
                </button>
              </div>
              <p className="mt-1 font-mono text-[11px] text-slate-600">
                analyst@trustchain.demo / TrustChainDemo2026!
              </p>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500">
          <Link href="/" className="hover:text-slate-300">
            ← Return to TrustChain AI Overview
          </Link>
        </p>
      </div>
    </div>
  );
}
