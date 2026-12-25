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
          "split-pill-label relative z-10 flex-1 px-5 py-2.5 text-sm font-medium text-center transition-colors duration-300",
          variant === "dark"
            ? "text-white"
            : "text-[#1D2023]"
        )}
      >
        {children}
      </span>
      <span className="split-pill-arrow-wrap relative z-10 px-3.5 py-2.5 bg-[#FCCF00] text-[#1D2023] font-mono text-sm leading-none flex items-center justify-center transition-[padding] duration-300">
        <span className="split-pill-arrow inline-block transition-transform duration-300">
          ↗
        </span>
      </span>
      {/* Smooth sweeping yellow hover/tap fill */}
      <span
        aria-hidden="true"
        className="split-pill-fill pointer-events-none absolute inset-0 bg-[#FCCF00]"
      />
    </>
  );

  const classes = cn(
    "split-pill relative inline-flex items-stretch rounded-full overflow-hidden border group shrink-0 cursor-pointer transition-all duration-300 active:scale-[0.98]",
    variant === "dark" ? "border-[#1D2023] bg-[#1D2023]" : "border-[#D4D0C5] bg-white",
    className
  );

  if (href) {
    if (external) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" data-variant={variant} className={classes}>
          {inner}
        </a>
      );
    }
    return (
      <Link href={href} data-variant={variant} className={classes}>
        {inner}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} data-variant={variant} className={classes}>
      {inner}
    </button>
  );
}
