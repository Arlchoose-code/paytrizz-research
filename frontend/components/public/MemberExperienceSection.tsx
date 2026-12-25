"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { formatDate, formatExperienceDuration } from "@/lib/utils/format";
import { Pagination } from "@/components/shared/Pagination";
import type { MemberExperience } from "@/types";

interface MemberExperienceSectionProps {
  experiences: MemberExperience[];
}

const PER_PAGE = 4;

export function MemberExperienceSection({ experiences }: MemberExperienceSectionProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return experiences;
    return experiences.filter(
      (exp) =>
        (exp.position || "").toLowerCase().includes(q) ||
        (exp.company || "").toLowerCase().includes(q) ||
        (exp.location || "").toLowerCase().includes(q) ||
        (exp.description || "").toLowerCase().includes(q)
    );
  }, [experiences, search]);

  const lastPage = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const safePage = Math.min(page, lastPage);
  const visible = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);
  const showControls = experiences.length > PER_PAGE;

  return (
    <section className="rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="eyebrow-label">Experience</span>
          <span className="rounded-full bg-[#F7F6F2] border border-[#E5E2D9] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#1D2023]">
            {experiences.length}
          </span>
        </div>

        {showControls && (
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search role, company, or location..."
              className="h-9 w-full rounded-full border border-[#D4D0C5] bg-[#FAFAF7] pl-8.5 pr-3 text-xs text-[#1D2023] placeholder:text-[#8E939A] transition-colors focus:outline-none focus:border-[#1D2023]"
            />
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D4D0C5] bg-[#FAFAF7] py-10 px-4 text-center text-xs text-[#5A6068]">
          No experiences match your search.
        </div>
      ) : (
        <ul
          className={
            visible.length > 1
              ? "grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6"
              : "space-y-5"
          }
        >
          {visible.map((exp, i) => {
            const dur = formatExperienceDuration(exp.start_date, exp.end_date, exp.is_current);
            return (
              <li key={exp.id || `${exp.company}-${i}`} className="border-l-2 border-[#FCCF00] pl-4 space-y-1">
                <div className="font-medium text-[#1D2023]">{exp.position}</div>
                <div className="text-sm text-[#5A6068]">
                  {exp.company}
                  {exp.location ? ` · ${exp.location}` : ""}
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#8E939A]">
                  <span>
                    {exp.start_date ? formatDate(exp.start_date, { year: "numeric", month: "short" }) : ""}
                    {" - "}
                    {exp.is_current
                      ? "Present"
                      : exp.end_date
                        ? formatDate(exp.end_date, { year: "numeric", month: "short" })
                        : "Present"}
                  </span>
                  {dur && (
                    <span className="rounded-full bg-[#F7F6F2] px-2 py-0.5 text-[#1D2023] text-[10px]">
                      {dur}
                    </span>
                  )}
                </div>
                {exp.description && (
                  <p className="text-xs text-[#5A6068] pt-1 leading-relaxed">{exp.description}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > PER_PAGE && (
        <Pagination
          currentPage={safePage}
          lastPage={lastPage}
          total={filtered.length}
          perPage={PER_PAGE}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}
