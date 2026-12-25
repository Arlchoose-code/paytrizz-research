import * as React from "react";
import { cn } from "@/lib/utils/cn";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[96px] w-full rounded-lg border border-[#D4D0C5] bg-white px-3 py-2 text-sm text-[#1D2023] placeholder:text-[#8E939A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FCCF00] focus-visible:border-[#1D2023] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";
