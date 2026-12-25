import type { MetadataRoute } from "next";

const backendOrigin = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const res = await fetch(`${backendOrigin}/sitemap.xml`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) throw new Error("sitemap fetch failed");
    const xml = await res.text();
    const entries: MetadataRoute.Sitemap = [];
    const locRegex = /<url>([\s\S]*?)<\/url>/g;
    let m: RegExpExecArray | null;
    while ((m = locRegex.exec(xml)) !== null) {
      const block = m[1];
      const loc = /<loc>([^<]+)<\/loc>/.exec(block)?.[1]?.trim();
      if (!loc) continue;
      const lastmod = /<lastmod>([^<]+)<\/lastmod>/.exec(block)?.[1]?.trim();
      const changefreq = /<changefreq>([^<]+)<\/changefreq>/.exec(block)?.[1]?.trim();
      const prio = /<priority>([^<]+)<\/priority>/.exec(block)?.[1]?.trim();
      entries.push({
        url: loc,
        lastModified: lastmod ? new Date(lastmod) : undefined,
        changeFrequency: changefreq as MetadataRoute.Sitemap[number]["changeFrequency"],
        priority: prio ? Number(prio) : 0.7,
      });
    }
    if (entries.length > 0) return entries;
  } catch {
    // fallback static list when backend is temporarily unreachable during build
  }

  return [
    { url: `${siteUrl}/`, priority: 1 },
    { url: `${siteUrl}/models`, priority: 0.9 },
    { url: `${siteUrl}/work`, priority: 0.9 },
    { url: `${siteUrl}/research`, priority: 0.9 },
    { url: `${siteUrl}/newsroom`, priority: 0.8 },
    { url: `${siteUrl}/team`, priority: 0.8 },
    { url: `${siteUrl}/about`, priority: 0.7 },
    { url: `${siteUrl}/contact`, priority: 0.7 },
    { url: `${siteUrl}/privacy`, priority: 0.4 },
    { url: `${siteUrl}/terms`, priority: 0.4 },
  ];
}
