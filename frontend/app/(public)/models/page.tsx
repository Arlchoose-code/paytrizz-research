import { Suspense } from "react";
import Link from "next/link";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildPageMetadata, requireActivePage } from "@/lib/seo";
import { Pagination } from "@/components/shared/Pagination";
import { ListingFilterBar } from "@/components/public/ListingFilterBar";
import type { AIModel, Category, PaginatedData, Tag } from "@/types";

export async function generateMetadata() {
  return buildPageMetadata("models", {
    title: "AI Models",
    description: "Open-weight AI models, evaluations, and release cards from PayTrizz Research.",
    path: "/models",
  });
}

export default async function ModelsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; category?: string; tag?: string }>;
}) {
  const sp = await searchParams;
  const pageRec = await requireActivePage("models");
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams({ page: String(page), per_page: "12" });
  if (sp.search) qs.set("search", sp.search);
  if (sp.category) qs.set("category", sp.category);
  if (sp.tag) qs.set("tag", sp.tag);

  const [res, categories, tags] = await Promise.all([
    serverFetchBackend<PaginatedData<AIModel>>(`/api/models?${qs.toString()}`, 30),
    serverFetchBackend<Category[]>("/api/categories?scope=model", 120),
    serverFetchBackend<Tag[]>("/api/tags?scope=model", 60),
  ]);
  const models = res?.data || [];

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-6xl space-y-10">
      <div className="space-y-4 max-w-3xl">
        <span className="eyebrow-label">Model Catalog</span>
        <h1 className="font-serif text-4xl sm:text-6xl text-[#1D2023] tracking-tight">
          {pageRec?.title || "Open-weight AI Models"}
        </h1>
        <p className="text-[#5A6068] text-base sm:text-lg">
          Reproducible models with published benchmarks, deployment snippets, and full contributor attribution.
        </p>
      </div>

      <Suspense fallback={null}>
        <ListingFilterBar
          basePath="/models"
          placeholder="Search models by name or summary..."
          categories={categories || []}
          tags={tags || []}
        />
      </Suspense>

      {models.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E2D9] bg-white p-12 text-center text-[#5A6068]">
          No models match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {models.map((m) => (
            <Link
              key={m.id}
              href={`/models/${m.slug}`}
              className="editorial-card group rounded-2xl border border-[#2A2E33] bg-[#1D2023] text-white p-7 flex flex-col justify-between gap-6 hover:border-[#FCCF00]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider">
                  <span className="text-[#FCCF00]">{m.version || "v1.0"}</span>
                  <span className="text-white/50">{m.license || "Open"}</span>
                </div>
                <h2 className="font-serif text-3xl text-white">{m.name}</h2>
                <p className="text-sm text-white/70 line-clamp-3">{m.summary}</p>
              </div>
              <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex flex-wrap gap-2 font-mono text-[11px] text-white/75">
                  {m.params_label && <span className="rounded-full border border-white/15 px-2.5 py-0.5">{m.params_label}</span>}
                  {m.context_label && <span className="rounded-full border border-white/15 px-2.5 py-0.5">{m.context_label}</span>}
                  {m.size_label && <span className="rounded-full border border-white/15 px-2.5 py-0.5">{m.size_label}</span>}
                </div>
                <div className="font-mono text-xs text-[#FCCF00] group-hover:translate-x-1 transition-transform">Inspect Model Card ↗</div>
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
          basePath="/models"
          queryParams={{ search: sp.search, category: sp.category, tag: sp.tag }}
        />
      )}
    </div>
  );
}
