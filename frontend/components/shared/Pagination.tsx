"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PaginationProps {
  currentPage: number;
  lastPage: number;
  total: number;
  perPage?: number;
  onPageChange?: (page: number) => void;
  basePath?: string;
  queryParams?: Record<string, string | undefined>;
}

export function Pagination({
  currentPage,
  lastPage,
  total,
  perPage,
  onPageChange,
  basePath,
  queryParams,
}: PaginationProps) {
  if (total === 0) return null;
  const safeLast = Math.max(1, lastPage);
  const start = perPage ? (currentPage - 1) * perPage + 1 : 1;
  const end = perPage ? Math.min(total, currentPage * perPage) : total;

  const pages: number[] = [];
  for (let i = Math.max(1, currentPage - 2); i <= Math.min(safeLast, currentPage + 2); i++) {
    pages.push(i);
  }

  const renderBtn = (page: number, label: React.ReactNode, disabled: boolean, active = false) => {
    const cls = active
      ? "bg-[#FCCF00] text-[#1D2023] border-[#FCCF00] font-semibold"
      : "bg-white text-[#1D2023] border-[#D4D0C5] hover:border-[#1D2023]";

    if (basePath && !disabled) {
      const sp = new URLSearchParams();
      if (queryParams) {
        for (const [k, v] of Object.entries(queryParams)) {
          if (v && v.trim()) sp.set(k, v.trim());
        }
      }
      sp.set("page", String(page));
      return (
        <Link
          key={`${label}-${page}`}
          href={`${basePath}?${sp.toString()}`}
          className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2.5 text-xs transition-colors ${cls}`}
        >
          {label}
        </Link>
      );
    }

    return (
      <Button
        key={`${label}-${page}`}
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => onPageChange?.(page)}
        className={`h-8 min-w-8 px-2.5 text-xs ${cls}`}
      >
        {label}
      </Button>
    );
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#E5E2D9] text-xs text-[#5A6068]">
      <div className="font-mono">
        {perPage ? `Showing ${start}-${end} of ${total}` : `${total} total`}
      </div>
      {safeLast > 1 && (
        <div className="flex items-center gap-1.5">
          {renderBtn(currentPage - 1, <ChevronLeft className="h-3.5 w-3.5" />, currentPage <= 1)}
          {pages.map((p) => renderBtn(p, p, false, p === currentPage))}
          {renderBtn(currentPage + 1, <ChevronRight className="h-3.5 w-3.5" />, currentPage >= safeLast)}
        </div>
      )}
    </div>
  );
}
