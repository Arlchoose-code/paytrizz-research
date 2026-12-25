"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Category, Tag } from "@/types";

interface ListingFilterBarProps {
  basePath: string;
  placeholder?: string;
  categories?: Category[];
  tags?: Tag[];
}

export function ListingFilterBar({
  basePath,
  placeholder = "Search...",
  categories = [],
  tags = [],
}: ListingFilterBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentSearch = searchParams.get("search") || "";
  const currentCat = searchParams.get("category") || "";
  const currentTag = searchParams.get("tag") || "";

  const [searchInput, setSearchInput] = useState(currentSearch);
  const [moreOpen, setMoreOpen] = useState(false);
  const [tagQuery, setTagQuery] = useState("");

  useEffect(() => {
    setSearchInput(currentSearch);
  }, [currentSearch]);

  const applyParams = (patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("page");
    for (const [k, v] of Object.entries(patch)) {
      if (v.trim()) next.set(k, v.trim());
      else next.delete(k);
    }
    const qs = next.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput.trim() !== currentSearch) {
        applyParams({ search: searchInput });
      }
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const hasFilters = Boolean(currentSearch || currentCat || currentTag);

  return (
    <div className="space-y-3 rounded-2xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 min-w-0">
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <div className="relative w-full min-w-0 sm:flex-1 sm:min-w-[200px]">
          <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={placeholder}
            className="pl-9 bg-white h-10 w-full"
          />
        </div>

        {categories.length > 0 && (
          <select
            value={currentCat}
            onChange={(e) => applyParams({ category: e.target.value })}
            aria-label="Filter by category"
            className="h-10 w-full sm:w-auto min-w-0 rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm text-[#1D2023]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput("");
              router.push(basePath);
            }}
          >
            <X className="h-3.5 w-3.5" /> Clear
          </Button>
        )}
      </div>

      {tags.length > 0 && (() => {
        const inlineLimit = 8;
        const inlineTags = tags.slice(0, inlineLimit);
        const activeExtra = currentTag && !inlineTags.some((t) => t.slug === currentTag)
          ? tags.find((t) => t.slug === currentTag)
          : undefined;
        const visibleTags = activeExtra ? [activeExtra, ...inlineTags] : inlineTags;
        const remainingCount = Math.max(0, tags.length - inlineLimit);
        const filteredTags = tagQuery.trim()
          ? tags.filter((t) => t.name.toLowerCase().includes(tagQuery.trim().toLowerCase()))
          : tags;

        return (
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleTags.map((t) => {
                const active = currentTag === t.slug;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyParams({ tag: active ? "" : t.slug })}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-mono transition-all cursor-pointer ${
                      active
                        ? "border-[#1D2023] bg-[#1D2023] text-[#FCCF00] active:scale-[0.96] active:opacity-90"
                        : "btn-sweep btn-sweep-yellow border-[#D4D0C5] bg-white text-[#5A6068]"
                    }`}
                  >
                    <span>{t.name}</span>
                    {typeof t.usage_count === "number" && (
                      <span className={`text-[10px] ${active ? "text-[#FCCF00]/80" : "text-[#8E939A]"}`}>
                        {t.usage_count}
                      </span>
                    )}
                  </button>
                );
              })}

              {remainingCount > 0 && (
                <button
                  type="button"
                  aria-expanded={moreOpen}
                  onClick={() => setMoreOpen((v) => !v)}
                  className="btn-sweep btn-sweep-yellow inline-flex items-center gap-1 rounded-full border border-dashed border-[#D4D0C5] bg-white px-2.5 py-1 text-[11px] font-mono text-[#1D2023] cursor-pointer"
                >
                  More tags (+{remainingCount})
                  <ChevronDown className={`h-3 w-3 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
                </button>
              )}
            </div>

            {remainingCount > 0 && moreOpen && (
              <div className="w-full min-w-0 rounded-xl border border-[#D4D0C5] bg-white p-3 shadow-sm space-y-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative flex-1 min-w-0">
                    <Search className="h-3.5 w-3.5 text-[#8E939A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <Input
                      value={tagQuery}
                      onChange={(e) => setTagQuery(e.target.value)}
                      placeholder="Filter tags..."
                      className="h-8 pl-8 text-xs w-full"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setMoreOpen(false)}
                    aria-label="Close tag filter"
                    className="btn-sweep btn-sweep-yellow inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E2D9] bg-white text-[#5A6068] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
                  {filteredTags.length === 0 ? (
                    <span className="text-xs text-[#8E939A] py-2">No matching tags.</span>
                  ) : (
                    filteredTags.map((t) => {
                      const active = currentTag === t.slug;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            applyParams({ tag: active ? "" : t.slug });
                            setMoreOpen(false);
                          }}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-mono transition-all cursor-pointer ${
                            active
                              ? "border-[#1D2023] bg-[#1D2023] text-[#FCCF00] active:scale-[0.96] active:opacity-90"
                              : "btn-sweep btn-sweep-yellow border-[#D4D0C5] bg-[#FAFAF7] text-[#5A6068]"
                          }`}
                        >
                          <span>{t.name}</span>
                          {typeof t.usage_count === "number" && (
                            <span className="text-[10px] opacity-70">{t.usage_count}</span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
