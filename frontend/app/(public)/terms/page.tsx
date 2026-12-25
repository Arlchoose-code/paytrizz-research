import { notFound } from "next/navigation";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildPageMetadata } from "@/lib/seo";
import { sanitizeRichHTML } from "@/lib/utils/sanitize";
import { formatDate, parseJsonSetting } from "@/lib/utils/format";
import type { PageRecord } from "@/types";

export async function generateMetadata() {
  return buildPageMetadata("terms", {
    title: "Terms of Service",
    description: "Terms of Service for PayTrizz Research.",
    path: "/terms",
  });
}

export default async function TermsPage() {
  const page = await serverFetchBackend<PageRecord>("/api/pages/terms", 60);
  if (!page) notFound();

  const bodySection = page.sections?.[0];
  const payload =
    typeof bodySection?.content_json === "string"
      ? parseJsonSetting<Record<string, unknown>>(bodySection.content_json, {})
      : (bodySection?.content_json as Record<string, unknown> | null) || {};
  const html = String(payload.html || payload.body || "<p>By accessing PayTrizz Research services and published materials, you agree to abide by applicable open-source licenses and acceptable use guidelines.</p>");

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-4xl space-y-8">
      <span className="eyebrow-label">Legal</span>
      <h1 className="font-serif text-4xl sm:text-5xl text-[#1D2023]">{page.title || "Terms of Service"}</h1>
      {page.updated_at && (
        <p className="font-mono text-xs text-[#5A6068]">Last updated: {formatDate(page.updated_at)}</p>
      )}
      <article
        className="editorial-prose rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-10"
        dangerouslySetInnerHTML={{ __html: sanitizeRichHTML(html) }}
      />
    </div>
  );
}
