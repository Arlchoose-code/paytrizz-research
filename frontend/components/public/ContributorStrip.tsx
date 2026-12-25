import Link from "next/link";
import type { Contributor } from "@/types";
import { initialsOf } from "@/lib/utils/format";

export function ContributorStrip({
  contributors,
  title = "Contributors",
}: {
  contributors?: Contributor[];
  title?: string;
}) {
  if (!contributors || contributors.length === 0) return null;
  return (
    <div className="border-t border-[#E5E2D9] pt-8 mt-10">
      <span className="eyebrow-label mb-4 block">{title}</span>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {contributors.map((c) => {
          const m = c.member;
          if (!m) return null;
          const img = m.avatar_media?.path_thumb || m.avatar_media?.path_original;
          return (
            <Link
              key={`${c.member_id}-${c.role_label}`}
              href={`/team/${m.slug}`}
              className="group flex items-center gap-3.5 rounded-xl border border-[#E5E2D9] bg-white p-3 hover:border-[#FCCF00] transition-colors"
            >
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-[#1D2023] text-[#FCCF00] flex items-center justify-center font-mono text-xs font-semibold">
                {img ? (
                  <img src={img} alt={m.name} className="h-full w-full object-cover" />
                ) : (
                  initialsOf(m.name)
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#1D2023] group-hover:underline decoration-[#FCCF00] decoration-2 truncate">
                  {m.name}
                </div>
                <div className="text-xs text-[#5A6068] truncate">
                  {c.role_label || m.role_title || "Contributor"}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
