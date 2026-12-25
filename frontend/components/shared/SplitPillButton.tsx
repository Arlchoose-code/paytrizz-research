import Link from "next/link";
import { cn } from "@/lib/utils/cn";

interface SplitPillButtonProps {
  href?: string;
  onClick?: () => void;
  children: React.ReactNode;
  variant?: "dark" | "light";
  className?: string;
  type?: "button" | "submit";
  external?: boolean;
}

export function SplitPillButton({
  href,
  onClick,
  children,
  variant = "dark",
  className,
  type = "button",
  external = false,
}: SplitPillButtonProps) {
  const inner = (
    <>
      <span
        className={cn(
          "relative z-10 flex-1 px-5 py-2.5 text-sm font-medium text-center transition-colors duration-300",
          variant === "dark"
            ? "text-white group-hover:text-[#1D2023]"
            : "text-[#1D2023]"
        )}
      >
        {children}
      </span>
      <span className="relative z-10 px-3.5 py-2.5 bg-[#FCCF00] text-[#1D2023] font-mono text-sm leading-none flex items-center justify-center transition-transform duration-300 group-hover:px-4">
        <span className="inline-block transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
          ↗
        </span>
      </span>
      {/* Smooth sweeping yellow hover fill */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 origin-right scale-x-0 bg-[#FCCF00] transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100"
      />
    </>
  );

  const classes = cn(
    "relative inline-flex items-stretch rounded-full overflow-hidden border group shrink-0 cursor-pointer transition-all duration-300 active:scale-[0.98] hover:shadow-[0_10px_24px_rgba(252,207,0,0.28)]",
    variant === "dark" ? "border-[#1D2023] bg-[#1D2023]" : "border-[#D4D0C5] bg-white hover:border-[#1D2023]",
    className
  );

  if (href) {
    if (external) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
          {inner}
        </a>
      );
    }
    return (
      <Link href={href} className={classes}>
        {inner}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} className={classes}>
      {inner}
    </button>
  );
}
