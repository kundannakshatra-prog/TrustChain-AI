import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#06070B] disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-violet-600 text-white hover:bg-violet-500 border border-violet-400/30 shadow-[0_0_20px_rgba(139,92,246,0.22)]",
        teal:
          "bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 border border-sky-400/35",
        outline:
          "border border-white/15 bg-white/[0.03] text-[#F4F4F0] hover:bg-white/[0.08] hover:border-white/25",
        ghost: "text-slate-300 hover:bg-white/[0.06] hover:text-white",
        danger: "bg-red-500/15 text-red-200 hover:bg-red-500/25 border border-red-400/35",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-4 text-sm",
        lg: "h-11 px-6 text-sm",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
);
Button.displayName = "Button";
