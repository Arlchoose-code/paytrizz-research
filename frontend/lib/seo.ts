import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { serverFetchBackend } from "./api/bff";
import { getPublicSettingsMap } from "./settings";
import type { PageRecord, SEOSetting, SocialLink } from "@/types";

const STATIC_SEO_KEYS = new Set([
  "home",
  "models",
  "work",
  "research",
  "newsroom",
  "team",
  "about",
  "contact",
  "privacy",
  "terms",
]);

export function resolveSiteUrl(settings?: Record<string, string>): string {
  const raw = settings?.site_url || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return raw.replace(/\/$/, "");
}

export const getSEORecord = cache(async (pageKey: string): Promise<SEOSetting | null> => {
  if (!STATIC_SEO_KEYS.has(pageKey)) return null;
  return serverFetchBackend<SEOSetting>(`/api/seo/${encodeURIComponent(pageKey)}`, 120);
});

/**
 * Ensures a public section page is active in the CMS; calls notFound() when disabled (404).
 */
export const requireActivePage = cache(async (pageKey: string): Promise<PageRecord> => {
  const page = await serverFetchBackend<PageRecord>(`/api/pages/${encodeURIComponent(pageKey)}`, 0);
  if (!page || page.is_active === false) {
    notFound();
  }
  return page;
});

/**
 * Strips duplicate trailing brand suffix using strict alternation (fixes old repo regex bug).
 */
export function cleanTitleSuffix(title: string, siteName: string): string {
  const clean = (title || "").trim();
  const brand = (siteName || "PayTrizz Research").trim();
  if (!clean) return brand;
  const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const suffixRe = new RegExp(`(?:\\s*[|\\-–—·•:]\\s*${escaped})+$`, "i");
  return clean.replace(suffixRe, "").trim() || brand;
}

/**
 * Always auto-pads the separator with a single space on both sides
 * so typing "-" or "|" in Site Settings yields "Title - PayTrizz Research".
 */
export function formatPageTitle(rawTitle: string, siteName: string, separator = "|"): string {
  const brand = (siteName || "PayTrizz Research").trim();
  const stripped = cleanTitleSuffix(rawTitle, brand);
  if (stripped.toLowerCase() === brand.toLowerCase()) {
    return brand;
  }
  const sep = (separator || "|").trim() || "|";
  return `${stripped} ${sep} ${brand}`;
}

export function resolveMediaUrl(pathOrUrl: string | null | undefined): string | undefined {
  if (!pathOrUrl) return undefined;
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) return pathOrUrl;
  return pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
}

function isSectionIndexed(pageKey: string, settings: Record<string, string>): boolean {
  if (pageKey === "models" || pageKey.startsWith("model:")) {
    return settings.robots_index_models !== "false";
  }
  if (pageKey === "work" || pageKey.startsWith("work:")) {
    return settings.robots_index_work !== "false";
  }
  if (pageKey === "research" || pageKey.startsWith("research:")) {
    return settings.robots_index_research !== "false";
  }
  if (pageKey === "newsroom" || pageKey.startsWith("newsroom:")) {
    return settings.robots_index_newsroom !== "false";
  }
  if (pageKey === "team" || pageKey.startsWith("team:")) {
    return settings.robots_index_team !== "false";
  }
  return true;
}

export async function buildPrivatePageMetadata(sectionTitle: string): Promise<Metadata> {
  const settings = await getPublicSettingsMap();
  const siteName = settings.site_name || "PayTrizz Research";
  const sep = settings.title_separator || "|";
  return {
    title: formatPageTitle(sectionTitle, siteName, sep),
    robots: { index: false, follow: false },
  };
}

export async function buildPageMetadata(
  pageKey: string,
  fallback: {
    title: string;
    description: string;
    path?: string;
    ogImage?: string | null;
    robots?: string;
    type?: "website" | "article";
  }
): Promise<Metadata> {
  const [seo, settings] = await Promise.all([
    getSEORecord(pageKey),
    getPublicSettingsMap(),
  ]);

  const siteUrl = resolveSiteUrl(settings);
  const siteName = settings.site_name || "PayTrizz Research";
  const sep = settings.title_separator || "|";
  const ogCandidate =
    seo?.og_media?.path_medium ||
    seo?.og_media?.path_original ||
    fallback.ogImage ||
    settings.og_default_image ||
    undefined;

  const resolvedOgImage = ogCandidate
    ? ogCandidate.startsWith("http")
      ? ogCandidate
      : `${siteUrl}${ogCandidate.startsWith("/") ? "" : "/"}${ogCandidate}`
    : undefined;

  const baseTitle = seo?.title || fallback.title;
  const title = formatPageTitle(baseTitle, siteName, sep);
  const description =
    seo?.description ||
    fallback.description ||
    settings.site_description ||
    settings.site_tagline ||
    "";
  const canonical = fallback.path ? `${siteUrl}${fallback.path}` : undefined;
  const sectionAllowed = isSectionIndexed(pageKey, settings);
  const robotsIndex =
    sectionAllowed &&
    (seo ? seo.robots_index : !(fallback.robots || "").toLowerCase().includes("noindex"));
  const robotsFollow = !(fallback.robots || "").toLowerCase().includes("nofollow");

  return {
    title,
    description,
    alternates: canonical ? { canonical } : undefined,
    robots: {
      index: robotsIndex,
      follow: robotsFollow,
    },
    openGraph: {
      title,
      description,
      type: fallback.type || "website",
      url: canonical,
      siteName,
      ...(resolvedOgImage ? { images: [{ url: resolvedOgImage, alt: baseTitle }] } : {}),
    },
    twitter: {
      card: resolvedOgImage ? "summary_large_image" : "summary_large_image",
      title,
      description,
      ...(resolvedOgImage ? { images: [resolvedOgImage] } : {}),
    },
  };
}

export function buildOrganizationJsonLd(
  settings: Record<string, string>,
  socials: SocialLink[] = []
) {
  const siteUrl = resolveSiteUrl(settings);
  const logo = resolveMediaUrl(settings.logo_url);
  const sameAs = socials
    .filter((s) => s.is_active && s.url && /^https?:\/\//i.test(s.url))
    .map((s) => s.url);

  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "ResearchOrganization",
    name: settings.site_name || "PayTrizz Research",
    url: siteUrl,
    description: settings.site_description || settings.site_tagline || "AI Research & Applied Engineering Lab",
    email: settings.contact_email || "hello@paytrizz.com",
  };
  if (logo) data.logo = logo.startsWith("http") ? logo : `${siteUrl}${logo}`;
  if (sameAs.length > 0) data.sameAs = sameAs;
  if (settings.contact_phone) data.telephone = settings.contact_phone;
  if (settings.contact_address) {
    data.address = {
      "@type": "PostalAddress",
      addressLocality: settings.contact_address,
    };
  }
  return data;
}

export function buildBreadcrumbJsonLd(
  siteUrl: string,
  items: { name: string; path: string }[]
) {
  const base = siteUrl.replace(/\/$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${base}${item.path.startsWith("/") ? "" : "/"}${item.path}`,
    })),
  };
}
