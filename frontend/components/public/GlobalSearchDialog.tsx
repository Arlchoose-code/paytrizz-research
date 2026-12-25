"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";

interface SearchHit {
  type: string;
  title: string;
  subtitle: string;
  href: string;
}

interface SearchBundle {
  models: SearchHit[];
  work: SearchHit[];
  research: SearchHit[];
  newsroom: SearchHit[];
  team: SearchHit[];
}

const GROUPS: Array<{ key: keyof SearchBundle; label: string }> = [
  { key: "models", label: "AI Models" },
  { key: "work", label: "Applied Work" },
  { key: "research", label: "Research" },
  { key: "newsroom", label: "Newsroom" },
  { key: "team", label: "Team" },
];

export function GlobalSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
      setActiveIdx(0);
    } else {
      setQuery("");
      setResults(null);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const json = await res.json();
        setResults(json.data || null);
        setActiveIdx(0);
      } catch {
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [query]);

  const flat: SearchHit[] = results
    ? GROUPS.flatMap((g) => results[g.key] || [])
    : [];

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-auto flex items-start justify-center bg-[#141619]/60 backdrop-blur-xs px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick search"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#D4D0C5] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#E5E2D9] px-4 py-3 transition-colors focus-within:border-[#FCCF00]">
          <Search className="h-4 w-4 text-[#8E939A] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && flat.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i + 1) % flat.length);
              } else if (e.key === "ArrowUp" && flat.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i - 1 + flat.length) % flat.length);
              } else if (e.key === "Enter" && flat[activeIdx]) {
                e.preventDefault();
                go(flat[activeIdx].href);
              }
            }}
            placeholder="Search models, work, research, newsroom, team..."
            className="flex-1 bg-transparent text-sm text-[#1D2023] placeholder:text-[#8E939A] outline-none focus:outline-none focus-visible:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close search"
            className="rounded-md p-1 text-[#5A6068] hover:text-[#1D2023] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {query.trim().length < 2 ? (
            <div className="py-8 text-center text-xs text-[#5A6068]">
              Type at least 2 characters to search across PayTrizz Research.
            </div>
          ) : loading ? (
            <div className="py-8 text-center text-xs text-[#5A6068]">Searching...</div>
          ) : flat.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#5A6068]">
              No results found for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            (() => {
              let runningIdx = 0;
              return GROUPS.map((g) => {
                const hits = results?.[g.key] || [];
                if (hits.length === 0) return null;
                return (
                  <div key={g.key} className="space-y-1">
                    <div className="px-2 font-mono text-[10px] uppercase tracking-widest text-[#8E939A]">
                      {g.label}
                    </div>
                    {hits.map((hit) => {
                      const thisIdx = runningIdx++;
                      const active = thisIdx === activeIdx;
                      return (
                        <button
                          key={`${hit.type}-${hit.href}`}
                          type="button"
                          onMouseEnter={() => setActiveIdx(thisIdx)}
                          onClick={() => go(hit.href)}
                          className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            active ? "bg-[#FFF5C2]" : "hover:bg-[#FAFAF7]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#1D2023] truncate">{hit.title}</div>
                            {hit.subtitle && (
                              <div className="text-xs text-[#5A6068] truncate">{hit.subtitle}</div>
                            )}
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 text-[#5A6068] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                );
              });
            })()
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#E5E2D9] bg-[#FAFAF7] px-4 py-2 text-[11px] text-[#5A6068] font-mono">
          <span>↑↓ Navigate · Enter Open · Esc Close</span>
          <span>Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
