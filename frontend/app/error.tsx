"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 py-20 text-center bg-[#F7F6F2]">
      <span className="eyebrow-label mb-4">System Error</span>
      <h1 className="font-serif text-4xl text-[#1D2023] mb-3">
        Something went wrong
      </h1>
      <p className="text-[#5A6068] max-w-md mb-8">
        An unexpected error occurred while rendering this view. Please try again or return to the homepage.
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="px-5 py-2.5 rounded-full bg-[#1D2023] text-white text-sm font-medium hover:bg-[#2A2E33] transition-colors cursor-pointer"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-full border border-[#D4D0C5] text-[#1D2023] text-sm font-medium hover:bg-white transition-colors"
        >
          Back Home
        </Link>
      </div>
    </div>
  );
}
