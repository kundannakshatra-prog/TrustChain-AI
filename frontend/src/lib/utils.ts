import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: string | number | null | undefined, currency = "INR"): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const num = typeof amount === "string" ? Number(amount) : amount;
  if (Number.isNaN(num)) return String(amount);
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString()}`;
  }
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function shortHash(hash: string | null | undefined, len = 12): string {
  if (!hash) return "—";
  return `${hash.slice(0, len)}…`;
}

export function statusBadgeVariant(status: string): "teal" | "amber" | "red" | "slate" | "navy" {
  const s = (status || "").toUpperCase();
  if (["APPROVAL_ELIGIBLE", "VERIFIED", "PUBLISHED", "PASSED", "COMPLETED", "RESOLVED", "CLEAR", "CALIBRATED"].includes(s)) {
    return "teal";
  }
  if (["REVIEW_REQUIRED", "UNDER_REVIEW", "INCOMPLETE", "AMBIGUOUS", "PENDING", "PRELIMINARY", "INSUFFICIENT_DATA", "REVIEW_TRIGGERED", "REQUIRED"].includes(s)) {
    return "amber";
  }
  if (["INELIGIBLE", "INSUFFICIENT_EVIDENCE", "FAILED", "OPEN", "CRITICAL", "HIGH", "REJECTED", "MISSING", "UNVERIFIED"].includes(s)) {
    return "red";
  }
  return "slate";
}
