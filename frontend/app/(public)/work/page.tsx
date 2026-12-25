import { Suspense } from "react";
import Link from "next/link";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildPageMetadata, requireActivePage } from "@/lib/seo";
import { Pagination } from "@/components/shared/Pagination";
import { ListingFilterBar } from "@/components/public/ListingFilterBar";
import type { Category, PaginatedData, Tag, WorkProject } from "@/types";

export async function generateMetadata() {
  return buildPageMetadata("work", {
    title: "Applied Work & Case Studies",
    description: "Production software platforms and applied AI systems built by PayTrizz Research.",
    path: "/work",
  });
}

export default async function WorkPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; category?: string; tag?: string }>;
}) {
  const sp = await searchParams;
  const pageRec = await requireActivePage("work");
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ page: String(page), per_page: "12" });
  if (sp.search) qs.set("search", sp.search);
  if (sp.category) qs.set("category", sp.category);
  if (sp.tag) qs.set("tag", sp.tag);

  const [res, categories, tags] = await Promise.all([
    serverFetchBackend<PaginatedData<WorkProject>>(`/api/work?${qs.toString()}`, 30),
    serverFetchBackend<Category[]>("/api/categories?scope=work", 120),
    serverFetchBackend<Tag[]>("/api/tags?scope=work", 60),
  ]);
  const items = res?.data || [];

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-6xl space-y-10">
      <div className="space-y-4 max-w-3xl">
        <span className="eyebrow-label">Applied Engineering</span>
        <h1 className="font-serif text-4xl sm:text-6xl text-[#1D2023] tracking-tight">
          {pageRec?.title || "Selected Work & Case Studies"}
        </h1>
        <p className="text-[#5A6068] text-base sm:text-lg">
          Full-stack web platforms, AI deployments, and distributed systems engineered with partners worldwide.
        </p>
      </div>

      <Suspense fallback={null}>
        <ListingFilterBar
          basePath="/work"
          placeholder="Search projects or clients..."
          categories={categories || []}
          tags={tags || []}
        />
      </Suspense>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E2D9] bg-white p-12 text-center text-[#5A6068]">
          No projects match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {items.map((w) => {
            const img = w.cover_media?.path_medium || w.cover_media?.path_original;
            return (
              <Link
                key={w.id}
                href={`/work/${w.slug}`}
                className="editorial-card group rounded-2xl overflow-hidden border border-[#E5E2D9] bg-white flex flex-col hover:border-[#1D2023]"
              >
                <div className="aspect-[16/10] bg-[#1D2023] flex items-center justify-center overflow-hidden">
                  {img ? (
                    <img src={img} alt={w.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="text-center p-6 space-y-2">
                      <span className="inline-block h-2.5 w-2.5 bg-[#FCCF00]" />
                      <div className="font-serif text-2xl text-white">{w.title}</div>
                      {w.client_name && <div className="font-mono text-[11px] uppercase text-white/50">{w.client_name}</div>}
                    </div>
                  )}
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
                      {w.category?.name && (
                        <span className="rounded-full bg-[#FFF5C2] px-2.5 py-0.5 text-[#1D2023]">{w.category.name}</span>
                      )}
                      {w.client_name && <span>{w.client_name}</span>}
                    </div>
                    <h2 className="font-serif text-2xl text-[#1D2023] group-hover:underline decoration-[#FCCF00] decoration-2 underline-offset-4">
                      {w.title}
                    </h2>
                    <p className="text-sm text-[#5A6068] line-clamp-3">{w.excerpt}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-[#E5E2D9] font-mono text-xs">
                    <span className="text-[#5A6068]">
                      {w.tags?.slice(0, 3).map((t) => t.name).join(" · ") || "Case Study"}
                    </span>
                    <span className="text-[#1D2023] group-hover:translate-x-0.5 transition-transform">View ↗</span>
                  </div>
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
          basePath="/work"
          queryParams={{ search: sp.search, category: sp.category, tag: sp.tag }}
        />
      )}
    </div>
  );
}
