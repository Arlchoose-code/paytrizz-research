"use client";

import React, { useState } from "react";
import { formatDate, formatExperienceDuration } from "@/lib/utils/format";
import type { MemberExperience } from "@/types";

interface MemberExperienceSectionProps {
  experiences: MemberExperience[];
}

const INITIAL_LIMIT = 4;

export function MemberExperienceSection({ experiences }: MemberExperienceSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? experiences : experiences.slice(0, INITIAL_LIMIT);

  return (
    <section className="rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-8 space-y-5">
      <div className="flex items-center gap-2.5">
        <span className="eyebrow-label">Experience</span>
        <span className="rounded-full bg-[#F7F6F2] border border-[#E5E2D9] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#1D2023]">
          {experiences.length}
        </span>
      </div>

      <ul className="divide-y divide-[#EFECE3]">
        {visible.map((exp, i) => {
          const dur = formatExperienceDuration(exp.start_date, exp.end_date, exp.is_current);
          return (
            <li
              key={exp.id || `${exp.company}-${i}`}
              className="py-5 first:pt-1 last:pb-1 grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-6 items-start"
            >
              <div className="md:col-span-3 flex flex-wrap md:flex-col items-center md:items-start gap-2 md:gap-1.5 pt-0.5">
                <span className="font-mono text-xs text-[#5A6068]">
                  {exp.start_date ? formatDate(exp.start_date, { year: "numeric", month: "short" }) : ""}
                  {" - "}
                  {exp.is_current
                    ? "Present"
                    : exp.end_date
                      ? formatDate(exp.end_date, { year: "numeric", month: "short" })
                      : "Present"}
                </span>
                {dur && (
                  <span className="rounded-full bg-[#F7F6F2] border border-[#E5E2D9] px-2.5 py-0.5 font-mono text-[10px] text-[#1D2023]">
                    {dur}
                  </span>
                )}
              </div>
              <div className="md:col-span-9 border-l-2 border-[#FCCF00] pl-4 space-y-1">
                <div className="font-medium text-[#1D2023]">{exp.position}</div>
                <div className="text-sm text-[#5A6068]">
                  {exp.company}
                  {exp.location ? ` · ${exp.location}` : ""}
                </div>
                {exp.description && (
                  <p className="text-sm text-[#42474F] pt-1 leading-relaxed max-w-2xl">
                    {exp.description}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {experiences.length > INITIAL_LIMIT && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-full border border-[#D4D0C5] bg-[#FAFAF7] px-5 py-2 text-xs font-mono font-medium text-[#1D2023] hover:border-[#1D2023] hover:bg-[#FFF5C2] transition-colors cursor-pointer"
          >
            {showAll ? "Show fewer" : `Show all ${experiences.length} experiences`}
          </button>
        </div>
      )}
    </section>
  );
}
