import { Suspense } from "react";
import Link from "next/link";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildPageMetadata, requireActivePage } from "@/lib/seo";
import { formatDate } from "@/lib/utils/format";
import { Pagination } from "@/components/shared/Pagination";
import { ListingFilterBar } from "@/components/public/ListingFilterBar";
import type { Category, PaginatedData, Publication, Tag } from "@/types";

export async function generateMetadata() {
  return buildPageMetadata("research", {
    title: "Research Publications",
    description: "Technical reports, benchmarks, and research notes from PayTrizz Research.",
    path: "/research",
  });
}

export default async function ResearchPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; category?: string; tag?: string }>;
}) {
  const sp = await searchParams;
  const pageRec = await requireActivePage("research");
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ type: "research", page: String(page), per_page: "12" });
  if (sp.search) qs.set("search", sp.search);
  if (sp.category) qs.set("category", sp.category);
  if (sp.tag) qs.set("tag", sp.tag);

  const [res, categories, tags] = await Promise.all([
    serverFetchBackend<PaginatedData<Publication>>(`/api/publications?${qs.toString()}`, 30),
    serverFetchBackend<Category[]>("/api/categories?scope=research", 120),
    serverFetchBackend<Tag[]>("/api/tags?scope=research", 60),
  ]);
  const items = res?.data || [];

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-6xl space-y-10">
      <div className="space-y-4 max-w-3xl">
        <span className="eyebrow-label">Publications</span>
        <h1 className="font-serif text-4xl sm:text-6xl text-[#1D2023] tracking-tight">{pageRec?.title || "Research"}</h1>
        <p className="text-[#5A6068] text-base sm:text-lg">
          Technical papers, architecture notes, and evaluation studies published by our research team.
        </p>
      </div>

      <Suspense fallback={null}>
        <ListingFilterBar
          basePath="/research"
          placeholder="Search research papers..."
          categories={categories || []}
          tags={tags || []}
        />
      </Suspense>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E2D9] bg-white p-12 text-center text-[#5A6068]">
          No research publications match your filter.
        </div>
      ) : (
        <div className="divide-y divide-[#E5E2D9] border-y border-[#E5E2D9]">
          {items.map((p) => (
            <Link key={p.id} href={`/research/${p.slug}`} className="group block py-8 hover:bg-white/70 px-3 -mx-3 rounded-xl transition-all duration-200">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
                    {p.category?.name && <span className="rounded-full bg-[#FFF5C2] px-2.5 py-0.5 text-[#1D2023]">{p.category.name}</span>}
                    <span>{formatDate(p.published_at || p.created_at)}</span>
                    <span>{p.reading_minutes} min read</span>
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-[#1D2023] group-hover:underline decoration-[#FCCF00] decoration-2 underline-offset-4">
                    {p.title}
                  </h2>
                  <p className="text-[#5A6068] leading-relaxed">{p.excerpt}</p>
                </div>
                <span className="font-mono text-xs uppercase tracking-wider text-[#1D2023] shrink-0 md:pt-6 group-hover:translate-x-1 transition-transform">
                  Read Paper ↗
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {res && (
        <Pagination
          currentPage={res.current_page}
          lastPage={res.last_page}
          total={res.total}
          perPage={res.per_page}
          basePath="/research"
          queryParams={{ search: sp.search, category: sp.category, tag: sp.tag }}
        />
      )}
    </div>
  );
}
