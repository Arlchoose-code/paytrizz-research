import { Suspense } from "react";
import Link from "next/link";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildPageMetadata, requireActivePage } from "@/lib/seo";
import { initialsOf } from "@/lib/utils/format";
import { Pagination } from "@/components/shared/Pagination";
import { ListingFilterBar } from "@/components/public/ListingFilterBar";
import type { PaginatedData, TeamMember } from "@/types";

export async function generateMetadata() {
  return buildPageMetadata("team", {
    title: "Team",
    description: "Meet the researchers, ML engineers, and product builders at PayTrizz Research.",
    path: "/team",
  });
}

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  const sp = await searchParams;
  const pageRec = await requireActivePage("team");
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ page: String(page), per_page: "12" });
  if (sp.search) qs.set("search", sp.search);

  const res = await serverFetchBackend<PaginatedData<TeamMember>>(`/api/team?${qs.toString()}`, 30);
  const members = res?.data || [];

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-6xl space-y-10">
      <div className="space-y-4 max-w-3xl">
        <span className="eyebrow-label">People</span>
        <h1 className="font-serif text-4xl sm:text-6xl text-[#1D2023] tracking-tight">
          {pageRec?.title || "The Lab Team"}
        </h1>
        <p className="text-[#5A6068] text-base sm:text-lg">
          A cross-disciplinary team spanning AI research, systems engineering, and full-stack product delivery.
        </p>
      </div>

      <Suspense fallback={null}>
        <ListingFilterBar basePath="/team" placeholder="Search team members by name, role, or skill..." />
      </Suspense>

      {members.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E2D9] bg-white p-12 text-center text-[#5A6068]">
          No team profiles match your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {members.map((m) => {
            const img = m.avatar_media?.path_medium || m.avatar_media?.path_original;
            return (
              <Link
                key={m.id}
                href={`/team/${m.slug}`}
                className="editorial-card group rounded-2xl overflow-hidden border border-[#E5E2D9] bg-white hover:border-[#1D2023] flex flex-col"
              >
                <div className="aspect-square bg-[#1D2023] flex items-center justify-center overflow-hidden">
                  {img ? (
                    <img src={img} alt={m.name} className="h-full w-full object-cover object-top group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <span className="font-serif text-5xl text-[#FCCF00]">{initialsOf(m.name)}</span>
                  )}
                </div>
                <div className="p-5 space-y-2 flex-1 flex flex-col">
                  <div>
                    <h2 className="font-serif text-2xl text-[#1D2023]">{m.name}</h2>
                    <p className="text-sm font-medium text-[#2A2E33]">{m.role_title}</p>
                    {m.focus_area && (
                      <p className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068] pt-1">
                        {m.focus_area}
                      </p>
                    )}
                  </div>
                  {m.skills && m.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 mt-auto">
                      {m.skills.slice(0, 4).map((sk) => (
                        <span key={sk} className="rounded-full bg-[#F7F6F2] border border-[#E5E2D9] px-2.5 py-0.5 font-mono text-[10px] text-[#2A2E33]">
                          {sk}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {res && (
        <Pagination
          currentPage={res.current_page}
          lastPage={res.last_page}
          total={res.total}
          perPage={res.per_page}
          basePath="/team"
          queryParams={{ search: sp.search }}
        />
      )}
    </div>
  );
}
