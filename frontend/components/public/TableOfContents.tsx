"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, List } from "lucide-react";
import type { TocHeading } from "@/lib/utils/math-toc";
import { cn } from "@/lib/utils/cn";

export function TableOfContents({ headings }: { headings: TocHeading[] }) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id || "");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (headings.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0 && visible[0].target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-100px 0px -65% 0px", threshold: 0 }
    );
    headings.forEach((h) => {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [headings]);

  if (headings.length < 2) return null;

  const list = (
    <ul className="space-y-1.5 text-sm">
      {headings.map((h) => {
        const isActive = activeId === h.id;
        return (
          <li key={h.id} className={h.level === 3 ? "pl-3.5" : ""}>
            <a
              href={`#${h.id}`}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "block border-l-2 py-0.5 pl-3 text-xs leading-relaxed transition-colors",
                isActive
                  ? "border-[#FCCF00] font-semibold text-[#1D2023]"
                  : "border-transparent text-[#5A6068] hover:border-[#D4D0C5] hover:text-[#1D2023]"
              )}
            >
              {h.text}
            </a>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {/* Mobile Collapsible TOC */}
      <div className="lg:hidden rounded-xl border border-[#E5E2D9] bg-white">
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 text-xs font-mono uppercase tracking-wider text-[#1D2023]"
        >
          <span className="inline-flex items-center gap-2">
            <List className="h-3.5 w-3.5 text-[#FCCF00]" /> On This Page ({headings.length})
          </span>
          <ChevronDown className={cn("h-4 w-4 transition-transform", mobileOpen && "rotate-180")} />
        </button>
        {mobileOpen && <div className="border-t border-[#E5E2D9] px-4 py-3">{list}</div>}
      </div>

      {/* Desktop Sticky TOC */}
      <aside className="hidden lg:block sticky top-28 self-start rounded-2xl border border-[#E5E2D9] bg-white p-5 space-y-3 max-h-[75vh] overflow-y-auto">
        <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#5A6068]">
          <List className="h-3.5 w-3.5 text-[#FCCF00]" /> Contents
        </div>
        {list}
      </aside>
    </>
  );
}
