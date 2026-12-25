import Link from "next/link";
import "katex/dist/katex.min.css";
import { notFound } from "next/navigation";
import { ArrowLeft, Code2, ExternalLink, FileText } from "lucide-react";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildBreadcrumbJsonLd, buildPageMetadata, requireActivePage, resolveSiteUrl } from "@/lib/seo";
import { getPublicSettingsMap } from "@/lib/settings";
import { safeHref } from "@/lib/utils/sanitize";
import { formatDate } from "@/lib/utils/format";
import { prepareArticleContent } from "@/lib/utils/math-toc";
import { ContributorStrip } from "@/components/public/ContributorStrip";
import { ReadingProgressBar } from "@/components/public/ReadingProgressBar";
import { TableOfContents } from "@/components/public/TableOfContents";
import { ZoomableImage } from "@/components/public/ZoomableImage";
import { CitationShareCard } from "@/components/public/CitationShareCard";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { JsonLd } from "@/components/shared/JsonLd";
import { SocialIcon } from "@/components/shared/SocialIcon";
import type { Publication } from "@/types";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pub = await serverFetchBackend<Publication>(`/api/publications/${encodeURIComponent(slug)}?type=research`, 0);
  if (!pub) return {};
  return buildPageMetadata(`research:${slug}`, {
    title: pub.title,
    description: pub.excerpt || pub.title,
    path: `/research/${slug}`,
    ogImage: pub.cover_media?.path_medium || pub.cover_media?.path_original,
    type: "article",
  });
}

export default async function ResearchDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireActivePage("research");
  const [pub, settings] = await Promise.all([
    serverFetchBackend<Publication>(`/api/publications/${encodeURIComponent(slug)}?type=research`, 0),
    getPublicSettingsMap(),
  ]);
  if (!pub) notFound();
  const codeLower = (pub.code_url || "").toLowerCase();

  const siteUrl = resolveSiteUrl(settings);
  const siteName = settings.site_name || "PayTrizz Research";
  const cover = pub.cover_media?.path_original || pub.cover_media?.path_medium;
  const article = prepareArticleContent(pub.content);
  const authorNames = (pub.contributors || []).map((c) => c.member?.name).filter((n): n is string => Boolean(n));
  const year = String(pub.published_at || pub.created_at || "2026").slice(0, 4);
  const authors = (pub.contributors || [])
    .filter((c) => c.member?.name)
    .map((c) => ({ "@type": "Person", name: c.member!.name }));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: pub.title,
    description: pub.excerpt || "",
    url: `${siteUrl}/research/${slug}`,
    datePublished: pub.published_at || pub.created_at,
    dateModified: pub.updated_at || pub.published_at,
    image: cover ? (cover.startsWith("http") ? cover : `${siteUrl}${cover}`) : undefined,
    author: authors.length > 0 ? authors : { "@type": "Organization", name: siteName },
    publisher: { "@type": "Organization", name: siteName },
  };
  const breadcrumb = buildBreadcrumbJsonLd(siteUrl, [
    { name: "Home", path: "/" },
    { name: "Research", path: "/research" },
    { name: pub.title, path: `/research/${slug}` },
  ]);

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-6xl space-y-10">
      <ReadingProgressBar />
      <PageViewTracker entityType="research" entitySlug={slug} />
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumb} />
      <Link href="/research" className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#5A6068] hover:text-[#1D2023]">
        <ArrowLeft className="h-3.5 w-3.5" /> All Research
      </Link>

      <header className="space-y-5">
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs uppercase tracking-wider text-[#5A6068]">
          {pub.category?.name && (
            <span className="rounded-full bg-[#FCCF00] px-3 py-0.5 text-[#1D2023] font-semibold">{pub.category.name}</span>
          )}
          <span>{formatDate(pub.published_at || pub.created_at)}</span>
          <span>· {pub.reading_minutes} min read</span>
        </div>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#1D2023] leading-[1.1] tracking-tight">{pub.title}</h1>
        <p className="text-lg text-[#5A6068] leading-relaxed">{pub.excerpt}</p>
        <div className="flex flex-wrap gap-3">
          {pub.paper_url && (
            <a href={safeHref(pub.paper_url)} target="_blank" rel="noopener noreferrer" className="group btn-sweep btn-sweep-yellow inline-flex items-center gap-2 rounded-full border border-[#1D2023] bg-[#1D2023] px-5 py-2 text-sm text-white">
              <FileText className="h-4 w-4 shrink-0 text-[#FCCF00] group-hover:text-[#1D2023] group-active:text-[#1D2023] transition-colors" />
              <span>Paper PDF</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#FCCF00] opacity-80 group-hover:text-[#1D2023] group-active:text-[#1D2023] transition-colors" />
            </a>
          )}
          {pub.code_url && (
            <a href={safeHref(pub.code_url)} target="_blank" rel="noopener noreferrer" className="btn-sweep btn-sweep-dark inline-flex items-center gap-2 rounded-full border border-[#D4D0C5] bg-white px-5 py-2 text-sm text-[#1D2023]">
              {codeLower.includes("github.com") ? (
                <SocialIcon platform="github" className="h-4 w-4 shrink-0" />
              ) : codeLower.includes("huggingface.co") ? (
                <SocialIcon platform="huggingface" className="h-4 w-4 shrink-0" />
              ) : (
                <Code2 className="h-4 w-4 shrink-0" />
              )}
              <span>Code</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </a>
          )}
        </div>
        {pub.tags && pub.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {pub.tags.map((t) => (
              <Link
                key={t.id}
                href={`/research?tag=${encodeURIComponent(t.slug)}`}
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

      <CitationShareCard
        title={pub.title}
        url={`${siteUrl}/research/${slug}`}
        authors={authorNames}
        year={year}
        publisher={siteName}
        bibtex={pub.bibtex}
      />

      <ContributorStrip contributors={pub.contributors} title="Authors" />
    </div>
  );
}
