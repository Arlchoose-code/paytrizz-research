import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Code2, ExternalLink, Globe } from "lucide-react";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildBreadcrumbJsonLd, buildPageMetadata, requireActivePage, resolveSiteUrl } from "@/lib/seo";
import { getPublicSettingsMap } from "@/lib/settings";
import { sanitizeRichHTML, safeHref } from "@/lib/utils/sanitize";
import { formatDate } from "@/lib/utils/format";
import { ContributorStrip } from "@/components/public/ContributorStrip";
import { ReadingProgressBar } from "@/components/public/ReadingProgressBar";
import { ShareBarCard } from "@/components/public/ShareButtons";
import { ZoomableGallery } from "@/components/public/ArticleLightbox";
import { ZoomableImage } from "@/components/public/ZoomableImage";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { JsonLd } from "@/components/shared/JsonLd";
import { SocialIcon } from "@/components/shared/SocialIcon";
import type { WorkProject } from "@/types";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await serverFetchBackend<WorkProject>(`/api/work/${encodeURIComponent(slug)}`, 0);
  if (!item) return {};
  return buildPageMetadata(`work:${slug}`, {
    title: item.title,
    description: item.excerpt || `${item.title} case study from PayTrizz Research.`,
    path: `/work/${slug}`,
    ogImage: item.cover_media?.path_medium || item.cover_media?.path_original,
    type: "article",
  });
}

export default async function WorkDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireActivePage("work");
  const [item, settings] = await Promise.all([
    serverFetchBackend<WorkProject>(`/api/work/${encodeURIComponent(slug)}`, 0),
    getPublicSettingsMap(),
  ]);
  if (!item) notFound();
  const repoLower = (item.repo_url || "").toLowerCase();

  const cover = item.cover_media?.path_original || item.cover_media?.path_medium;
  const siteUrl = resolveSiteUrl(settings);
  const siteName = settings.site_name || "PayTrizz Research";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: item.title,
    description: item.excerpt || "",
    url: `${siteUrl}/work/${slug}`,
    datePublished: item.published_at || item.created_at,
    dateModified: item.updated_at || item.published_at,
    image: cover ? (cover.startsWith("http") ? cover : `${siteUrl}${cover}`) : undefined,
    creator: { "@type": "Organization", name: siteName },
  };
  const breadcrumb = buildBreadcrumbJsonLd(siteUrl, [
    { name: "Home", path: "/" },
    { name: "Work", path: "/work" },
    { name: item.title, path: `/work/${slug}` },
  ]);

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-5xl space-y-10">
      <ReadingProgressBar />
      <PageViewTracker entityType="work" entitySlug={slug} />
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumb} />
      <Link href="/work" className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#5A6068] hover:text-[#1D2023]">
        <ArrowLeft className="h-3.5 w-3.5" /> All Work
      </Link>

      <header className="space-y-5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs uppercase tracking-wider">
          {item.category?.name && (
            <span className="rounded-full bg-[#FCCF00] px-3 py-0.5 text-[#1D2023] font-semibold">
              {item.category.name}
            </span>
          )}
          {item.client_name && <span className="text-[#5A6068]">Client: {item.client_name}</span>}
          {(item.started_at || item.completed_at) && (
            <span className="text-[#5A6068]">
              {item.started_at ? formatDate(item.started_at, { year: "numeric", month: "short" }) : ""}
              {item.started_at && item.completed_at ? " - " : ""}
              {item.completed_at
                ? formatDate(item.completed_at, { year: "numeric", month: "short" })
                : item.started_at
                  ? " - Ongoing"
                  : ""}
            </span>
          )}
        </div>
        <h1 className="font-serif text-4xl sm:text-6xl text-[#1D2023] tracking-tight leading-[1.08]">
          {item.title}
        </h1>
        <p className="text-lg text-[#5A6068] max-w-3xl leading-relaxed">{item.excerpt}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          {item.project_url && (
            <a href={safeHref(item.project_url)} target="_blank" rel="noopener noreferrer" className="group btn-sweep btn-sweep-yellow inline-flex items-center gap-2 rounded-full border border-[#1D2023] bg-[#1D2023] px-5 py-2.5 text-sm font-medium text-white">
              <Globe className="h-4 w-4 shrink-0 text-[#FCCF00] group-hover:text-[#1D2023] group-active:text-[#1D2023] transition-colors" />
              <span>Visit Live Project</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#FCCF00] opacity-80 group-hover:text-[#1D2023] group-active:text-[#1D2023] transition-colors" />
            </a>
          )}
          {item.repo_url && (
            <a href={safeHref(item.repo_url)} target="_blank" rel="noopener noreferrer" className="btn-sweep btn-sweep-dark inline-flex items-center gap-2 rounded-full border border-[#D4D0C5] bg-white px-5 py-2.5 text-sm font-medium text-[#1D2023]">
              {repoLower.includes("github.com") ? (
                <SocialIcon platform="github" className="h-4 w-4 shrink-0" />
              ) : repoLower.includes("huggingface.co") ? (
                <SocialIcon platform="huggingface" className="h-4 w-4 shrink-0" />
              ) : (
                <Code2 className="h-4 w-4 shrink-0" />
              )}
              <span>Source Code</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </a>
          )}
        </div>
      </header>

      {cover && (
        <ZoomableImage src={cover} alt={item.title} className="w-full max-h-[520px] object-cover" />
      )}

      {(item.challenge || item.solution || item.result) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {item.challenge && (
            <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-2">
              <span className="eyebrow-label">Challenge</span>
              <p className="text-sm text-[#2A2E33] leading-relaxed">{item.challenge}</p>
            </div>
          )}
          {item.solution && (
            <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-2">
              <span className="eyebrow-label">Solution</span>
              <p className="text-sm text-[#2A2E33] leading-relaxed">{item.solution}</p>
            </div>
          )}
          {item.result && (
            <div className="rounded-2xl border border-[#FCCF00] bg-[#FFFDF0] p-6 space-y-2">
              <span className="eyebrow-label">Outcome</span>
              <p className="text-sm text-[#1D2023] leading-relaxed font-medium">{item.result}</p>
            </div>
          )}
        </div>
      )}

      {item.tags && item.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {item.tags.map((t) => (
            <span key={t.id} className="rounded-full border border-[#D4D0C5] bg-white px-3 py-1 font-mono text-xs text-[#2A2E33]">
              {t.name}
            </span>
          ))}
        </div>
      )}

      {item.content && (
        <article
          className="editorial-prose rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-10"
          dangerouslySetInnerHTML={{ __html: sanitizeRichHTML(item.content) }}
        />
      )}

      {item.images && item.images.length > 0 && (
        <div className="space-y-4">
          <span className="eyebrow-label block">Gallery</span>
          <ZoomableGallery
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            slides={item.images
              .map((g) => {
                const u = g.media?.path_original || g.media?.path_medium;
                return u ? { src: u, alt: g.caption || item.title, caption: g.caption || undefined } : null;
              })
              .filter((s): s is { src: string; alt: string; caption: string | undefined } => Boolean(s))}
          />
        </div>
      )}

      <ShareBarCard title={item.title} url={`${siteUrl}/work/${slug}`} label="Share Case Study" />

      <ContributorStrip contributors={item.contributors} title="Engineering Team" />
    </div>
  );
}
