import Link from "next/link";
import "katex/dist/katex.min.css";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, FileText, Globe } from "lucide-react";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildBreadcrumbJsonLd, buildPageMetadata, requireActivePage, resolveSiteUrl } from "@/lib/seo";
import { getPublicSettingsMap } from "@/lib/settings";
import { safeHref } from "@/lib/utils/sanitize";
import { formatDate, parseJsonSetting } from "@/lib/utils/format";
import { prepareArticleContent } from "@/lib/utils/math-toc";
import { ContributorStrip } from "@/components/public/ContributorStrip";
import { CopyButton } from "@/components/public/CopyButton";
import { ReadingProgressBar } from "@/components/public/ReadingProgressBar";
import { TableOfContents } from "@/components/public/TableOfContents";
import { ZoomableImage } from "@/components/public/ZoomableImage";
import { CitationShareCard } from "@/components/public/CitationShareCard";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { JsonLd } from "@/components/shared/JsonLd";
import { SocialIcon } from "@/components/shared/SocialIcon";
import type { AIModel, BenchmarkMetric } from "@/types";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const model = await serverFetchBackend<AIModel>(`/api/models/${encodeURIComponent(slug)}`, 0);
  if (!model) return {};
  return buildPageMetadata(`model:${slug}`, {
    title: model.name,
    description: model.summary || `${model.name} model card from PayTrizz Research.`,
    path: `/models/${slug}`,
    ogImage: model.cover_media?.path_medium || model.cover_media?.path_original,
    type: "article",
  });
}

export default async function ModelDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireActivePage("models");
  const [model, settings] = await Promise.all([
    serverFetchBackend<AIModel>(`/api/models/${encodeURIComponent(slug)}`, 0),
    getPublicSettingsMap(),
  ]);
  if (!model) notFound();

  const benchmarks: BenchmarkMetric[] = Array.isArray(model.benchmarks_json)
    ? model.benchmarks_json
    : parseJsonSetting<BenchmarkMetric[]>(model.benchmarks_json as string, []);

  const rawSpecs = Array.isArray(model.specs_json)
    ? (model.specs_json as Array<{ label: string; value: string }>)
    : parseJsonSetting<Array<{ label: string; value: string }>>(model.specs_json as string, []);

  const siteUrl = resolveSiteUrl(settings);
  const siteName = settings.site_name || "PayTrizz Research";
  const coverUrl = model.cover_media?.path_original || model.cover_media?.path_medium;
  const article = prepareArticleContent(model.content);
  const authors = (model.contributors || []).map((c) => c.member?.name).filter((n): n is string => Boolean(n));
  const year = String((model.release_date || model.published_at || model.created_at || "2026")).slice(0, 4);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: model.name,
    applicationCategory: "AI Model",
    softwareVersion: model.version || "v1.0",
    description: model.summary || "",
    url: `${siteUrl}/models/${slug}`,
    datePublished: model.release_date || model.published_at || model.created_at,
    dateModified: model.updated_at || model.published_at,
    image: coverUrl ? (coverUrl.startsWith("http") ? coverUrl : `${siteUrl}${coverUrl}`) : undefined,
    license: model.license || undefined,
    publisher: { "@type": "Organization", name: siteName },
  };
  const breadcrumb = buildBreadcrumbJsonLd(siteUrl, [
    { name: "Home", path: "/" },
    { name: "Models", path: "/models" },
    { name: model.name, path: `/models/${slug}` },
  ]);

  return (
    <div className="pt-28 pb-20">
      <ReadingProgressBar />
      <PageViewTracker entityType="model" entitySlug={slug} />
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumb} />
      {/* Dark Model Card Hero */}
      <section className="bg-[#1D2023] text-white py-14 sm:py-20 px-4 sm:px-6 mb-12">
        <div className="mx-auto max-w-5xl space-y-6">
          <Link href="/models" className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-white/60 hover:text-[#FCCF00]">
            <ArrowLeft className="h-3.5 w-3.5" /> All Models
          </Link>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-wider">
            <span className="rounded-full bg-[#FCCF00] px-3 py-0.5 text-[#1D2023] font-semibold">
              {model.version || "v1.0"}
            </span>
            {model.category?.name && (
              <span className="rounded-full border border-white/20 px-3 py-0.5 text-white/80">
                {model.category.name}
              </span>
            )}
            {model.release_date && (
              <span className="text-white/60">
                Released {formatDate(model.release_date)}
              </span>
            )}
          </div>
          <h1 className="font-serif text-4xl sm:text-6xl text-white tracking-tight">{model.name}</h1>
          <p className="text-lg text-white/75 max-w-3xl leading-relaxed">{model.summary}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-white/10">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">Parameters</div>
              <div className="font-serif text-2xl mt-1">{model.params_label || "-"}</div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">Weights Size</div>
              <div className="font-serif text-2xl mt-1">{model.size_label || "-"}</div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">Context</div>
              <div className="font-serif text-2xl mt-1">{model.context_label || "-"}</div>
            </div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-white/50">License</div>
              <div className="font-serif text-2xl mt-1">{model.license || "-"}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-4">
            {model.hf_url && (
              <a href={safeHref(model.hf_url)} target="_blank" rel="noopener noreferrer" className="btn-sweep btn-sweep-ink-yellow inline-flex items-center gap-2 rounded-full border border-[#FCCF00] bg-[#FCCF00] px-5 py-2.5 text-sm font-semibold text-[#1D2023]">
                <SocialIcon platform="huggingface" className="h-4 w-4 shrink-0" />
                <span>Hugging Face</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" />
              </a>
            )}
            {model.github_url && (
              <a href={safeHref(model.github_url)} target="_blank" rel="noopener noreferrer" className="btn-sweep btn-sweep-yellow inline-flex items-center gap-2 rounded-full border border-white/25 bg-transparent px-5 py-2.5 text-sm text-white">
                <SocialIcon platform="github" className="h-4 w-4 shrink-0" />
                <span>GitHub</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" />
              </a>
            )}
            {model.demo_url && (
              <a href={safeHref(model.demo_url)} target="_blank" rel="noopener noreferrer" className="btn-sweep btn-sweep-yellow inline-flex items-center gap-2 rounded-full border border-white/25 bg-transparent px-5 py-2.5 text-sm text-white">
                <Globe className="h-4 w-4 shrink-0" />
                <span>Live Demo</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" />
              </a>
            )}
            {model.paper_url && (
              <a href={safeHref(model.paper_url)} target="_blank" rel="noopener noreferrer" className="btn-sweep btn-sweep-yellow inline-flex items-center gap-2 rounded-full border border-white/25 bg-transparent px-5 py-2.5 text-sm text-white">
                <FileText className="h-4 w-4 shrink-0" />
                <span>Paper PDF</span>
                <ExternalLink className="h-3.5 w-3.5 opacity-70" />
              </a>
            )}
          </div>
          {model.tags && model.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {model.tags.map((t) => (
                <Link
                  key={t.id}
                  href={`/models?tag=${encodeURIComponent(t.slug)}`}
                  className="rounded-full border border-white/15 px-3 py-0.5 font-mono text-[11px] text-white/75 hover:border-[#FCCF00] hover:text-[#FCCF00]"
                >
                  {t.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
        {coverUrl && (
          <ZoomableImage src={coverUrl} alt={model.name} className="w-full max-h-[480px] object-cover" />
        )}
        {Array.isArray(rawSpecs) && rawSpecs.length > 0 && (
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-4">
            <span className="eyebrow-label block">Specifications</span>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {rawSpecs.map((sp, idx) => (
                <div key={idx} className="rounded-xl border border-[#EFECE3] bg-[#FAFAF7] p-4">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">{sp.label}</dt>
                  <dd className="text-sm font-medium text-[#1D2023] mt-1">{sp.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {model.install_snippet && (
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="eyebrow-label">Quick Start</span>
              <CopyButton text={model.install_snippet} label="Copy Command" />
            </div>
            <pre className="rounded-xl bg-[#1D2023] text-[#F7F6F2] p-4 font-mono text-xs sm:text-sm overflow-x-auto">
              <code>{model.install_snippet}</code>
            </pre>
          </div>
        )}

        {benchmarks.length > 0 && (
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-5">
            <span className="eyebrow-label block">Evaluation Benchmarks</span>
            <div className="space-y-4">
              {benchmarks.map((b, i) => {
                const label = b.metric || b.benchmark || b.name || `Metric ${i + 1}`;
                const score = Number(b.score) || 0;
                const pct = Math.min(100, Math.max(0, score));
                return (
                  <div key={label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[#1D2023]">{label}</span>
                      <span className="font-mono text-xs text-[#1D2023]">
                        {score}{b.unit || "%"}
                        {b.baseline !== undefined && (
                          <span className="text-[#5A6068] ml-2">(baseline {b.baseline}{b.unit || "%"})</span>
                        )}
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#EFECE3] overflow-hidden">
                      <div className="h-full rounded-full bg-[#FCCF00] transition-all duration-700" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {article.html && (
          <div className={article.headings.length >= 2 ? "grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" : ""}>
            {article.headings.length >= 2 && (
              <div className="lg:col-span-3 lg:order-2">
                <TableOfContents headings={article.headings} />
              </div>
            )}
            <article
              className={`editorial-prose rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-10 ${article.headings.length >= 2 ? "lg:col-span-9 lg:order-1" : ""}`}
              dangerouslySetInnerHTML={{ __html: article.html }}
            />
          </div>
        )}

        <CitationShareCard
          title={model.name}
          url={`${siteUrl}/models/${slug}`}
          authors={authors}
          year={year}
          publisher={siteName}
          bibtex={model.bibtex}
        />

        <ContributorStrip contributors={model.contributors} title="Model Authors & Contributors" />
      </div>
    </div>
  );
}
