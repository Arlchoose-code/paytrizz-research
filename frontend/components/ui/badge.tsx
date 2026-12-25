import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#1D2023] bg-[#1D2023] text-white",
        accent: "border-[#FCCF00] bg-[#FCCF00] text-[#1D2023]",
        soft: "border-[#E5E2D9] bg-[#EFECE3] text-[#1D2023]",
        outline: "border-[#D4D0C5] bg-transparent text-[#5A6068]",
        success: "border-emerald-200 bg-emerald-50 text-emerald-800",
        warning: "border-amber-300 bg-amber-50 text-amber-900",
        danger: "border-red-200 bg-red-50 text-red-700",
      },
    },
    defaultVariants: {
      variant: "soft",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
