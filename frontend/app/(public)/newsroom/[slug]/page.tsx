import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildBreadcrumbJsonLd, buildPageMetadata, requireActivePage, resolveSiteUrl } from "@/lib/seo";
import { getPublicSettingsMap } from "@/lib/settings";
import { sanitizeRichHTML } from "@/lib/utils/sanitize";
import { formatDate } from "@/lib/utils/format";
import { ContributorStrip } from "@/components/public/ContributorStrip";
import { ReadingProgressBar } from "@/components/public/ReadingProgressBar";
import { ShareBarCard } from "@/components/public/ShareButtons";
import { ZoomableImage } from "@/components/public/ZoomableImage";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { JsonLd } from "@/components/shared/JsonLd";
import type { Publication } from "@/types";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pub = await serverFetchBackend<Publication>(`/api/publications/${encodeURIComponent(slug)}?type=newsroom`, 0);
  if (!pub) return {};
  return buildPageMetadata(`newsroom:${slug}`, {
    title: pub.title,
    description: pub.excerpt || pub.title,
    path: `/newsroom/${slug}`,
    ogImage: pub.cover_media?.path_medium || pub.cover_media?.path_original,
    type: "article",
  });
}

export default async function NewsroomDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireActivePage("newsroom");
  const [pub, settings] = await Promise.all([
    serverFetchBackend<Publication>(`/api/publications/${encodeURIComponent(slug)}?type=newsroom`, 0),
    getPublicSettingsMap(),
  ]);
  if (!pub) notFound();

  const siteUrl = resolveSiteUrl(settings);
  const siteName = settings.site_name || "PayTrizz Research";
  const cover = pub.cover_media?.path_original || pub.cover_media?.path_medium;
  const authors = (pub.contributors || [])
    .filter((c) => c.member?.name)
    .map((c) => ({ "@type": "Person", name: c.member!.name }));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: pub.title,
    description: pub.excerpt || "",
    url: `${siteUrl}/newsroom/${slug}`,
    datePublished: pub.published_at || pub.created_at,
    dateModified: pub.updated_at || pub.published_at,
    image: cover ? (cover.startsWith("http") ? cover : `${siteUrl}${cover}`) : undefined,
    author: authors.length > 0 ? authors : { "@type": "Organization", name: siteName },
    publisher: { "@type": "Organization", name: siteName },
  };
  const breadcrumb = buildBreadcrumbJsonLd(siteUrl, [
    { name: "Home", path: "/" },
    { name: "Newsroom", path: "/newsroom" },
    { name: pub.title, path: `/newsroom/${slug}` },
  ]);

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-4xl space-y-10">
      <ReadingProgressBar />
      <PageViewTracker entityType="newsroom" entitySlug={slug} />
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumb} />
      <Link href="/newsroom" className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#5A6068] hover:text-[#1D2023]">
        <ArrowLeft className="h-3.5 w-3.5" /> Newsroom
      </Link>
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-wider text-[#5A6068]">
          {pub.category?.name && (
            <span className="rounded-full bg-[#FCCF00] px-3 py-0.5 text-[#1D2023] font-semibold">
              {pub.category.name}
            </span>
          )}
          <span>{formatDate(pub.published_at || pub.created_at)} · {pub.reading_minutes} min read</span>
        </div>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#1D2023] leading-[1.1] tracking-tight">{pub.title}</h1>
        <p className="text-lg text-[#5A6068]">{pub.excerpt}</p>
        {pub.tags && pub.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {pub.tags.map((t) => (
              <Link
                key={t.id}
                href={`/newsroom?tag=${encodeURIComponent(t.slug)}`}
                className="rounded-full border border-[#D4D0C5] bg-white px-3 py-0.5 font-mono text-[11px] text-[#2A2E33] hover:border-[#1D2023]"
              >
                {t.name}
              </Link>
            ))}
          </div>
        )}
      </header>
      {cover && (
        <ZoomableImage src={cover} alt={pub.title} className="w-full max-h-[480px] object-cover" />
      )}
      <article
        className="editorial-prose rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-10"
        dangerouslySetInnerHTML={{ __html: sanitizeRichHTML(pub.content) }}
      />
      <ShareBarCard title={pub.title} url={`${siteUrl}/newsroom/${slug}`} label="Share Dispatch" />
      <ContributorStrip contributors={pub.contributors} title="By" />
    </div>
  );
}
