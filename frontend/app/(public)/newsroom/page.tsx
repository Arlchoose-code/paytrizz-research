import { Suspense } from "react";
import Link from "next/link";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildPageMetadata, requireActivePage } from "@/lib/seo";
import { formatDate } from "@/lib/utils/format";
import { Pagination } from "@/components/shared/Pagination";
import { ListingFilterBar } from "@/components/public/ListingFilterBar";
import type { Category, PaginatedData, Publication, Tag } from "@/types";

export async function generateMetadata() {
  return buildPageMetadata("newsroom", {
    title: "Newsroom",
    description: "Announcements, releases, and lab dispatches from PayTrizz Research.",
    path: "/newsroom",
  });
}

export default async function NewsroomPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; category?: string; tag?: string }>;
}) {
  const sp = await searchParams;
  const pageRec = await requireActivePage("newsroom");
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ type: "newsroom", page: String(page), per_page: "12" });
  if (sp.search) qs.set("search", sp.search);
  if (sp.category) qs.set("category", sp.category);
  if (sp.tag) qs.set("tag", sp.tag);

  const [res, categories, tags] = await Promise.all([
    serverFetchBackend<PaginatedData<Publication>>(`/api/publications?${qs.toString()}`, 30),
    serverFetchBackend<Category[]>("/api/categories?scope=newsroom", 120),
    serverFetchBackend<Tag[]>("/api/tags?scope=newsroom", 60),
  ]);
  const items = res?.data || [];

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-6xl space-y-10">
      <div className="space-y-4 max-w-3xl">
        <span className="eyebrow-label">Dispatches</span>
        <h1 className="font-serif text-4xl sm:text-6xl text-[#1D2023] tracking-tight">{pageRec?.title || "Newsroom"}</h1>
        <p className="text-[#5A6068] text-base sm:text-lg">
          Updates on model releases, engineering launches, and lab milestones.
        </p>
      </div>

      <Suspense fallback={null}>
        <ListingFilterBar
          basePath="/newsroom"
          placeholder="Search newsroom dispatches..."
          categories={categories || []}
          tags={tags || []}
        />
      </Suspense>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E2D9] bg-white p-12 text-center text-[#5A6068]">
          No announcements match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {items.map((p) => (
            <Link key={p.id} href={`/newsroom/${p.slug}`} className="editorial-card group rounded-2xl border border-[#E5E2D9] bg-white p-7 flex flex-col justify-between gap-5 hover:border-[#1D2023]">
              <div className="space-y-3">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
                  {formatDate(p.published_at || p.created_at)} · {p.reading_minutes} min read
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#1D2023] group-hover:underline decoration-[#FCCF00] decoration-2 underline-offset-4">
                  {p.title}
                </h2>
                <p className="text-sm text-[#5A6068] line-clamp-3">{p.excerpt}</p>
              </div>
              <span className="font-mono text-xs text-[#1D2023] group-hover:translate-x-1 transition-transform">Read Dispatch ↗</span>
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
          basePath="/newsroom"
          queryParams={{ search: sp.search, category: sp.category, tag: sp.tag }}
        />
      )}
    </div>
  );
}
