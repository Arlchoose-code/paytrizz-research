import type { MetadataRoute } from "next";

const backendOrigin = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const revalidate = 300;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const defaultRules = [
    {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/portal/", "/webmail/", "/api/", "/login", "/forgot-password", "/reset-password", "/change-password"],
    },
  ];
  let sitemapUrl = `${siteUrl}/sitemap.xml`;

  try {
    const res = await fetch(`${backendOrigin}/robots.txt`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const txt = await res.text();
      const rules: Array<{ userAgent: string; allow?: string; disallow: string[] }> = [];
      let current: { userAgent: string; allow?: string; disallow: string[] } | null = null;

      for (const rawLine of txt.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        const lower = line.toLowerCase();
        if (lower.startsWith("user-agent:")) {
          if (current) rules.push(current);
          current = { userAgent: line.slice(11).trim(), disallow: [] };
        } else if (lower.startsWith("allow:") && current) {
          current.allow = line.slice(6).trim();
        } else if (lower.startsWith("disallow:") && current) {
          const val = line.slice(9).trim();
          if (val) current.disallow.push(val);
        } else if (lower.startsWith("sitemap:")) {
          const val = line.slice(8).trim();
          if (val) sitemapUrl = val;
        }
      }
      if (current) rules.push(current);
      if (rules.length > 0) {
        return { rules, sitemap: sitemapUrl };
      }
    }
  } catch {
    // use defaults if backend unavailable
  }

  return { rules: defaultRules, sitemap: sitemapUrl };
}
