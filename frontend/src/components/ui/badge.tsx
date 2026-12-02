import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-mono font-medium tracking-tight",
  {
    variants: {
      variant: {
        navy: "border-violet-500/35 bg-violet-500/15 text-violet-200",
        violet: "border-violet-500/35 bg-violet-500/15 text-violet-200",
        cyan: "border-sky-400/35 bg-sky-400/10 text-sky-200",
        slate: "border-white/10 bg-white/[0.05] text-slate-300",
        teal: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
        amber: "border-amber-400/35 bg-amber-400/10 text-amber-300",
        red: "border-red-400/35 bg-red-400/10 text-red-300",
      },
    },
    defaultVariants: {
      variant: "slate",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
