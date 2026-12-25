import { serverFetchBackend } from "@/lib/api/bff";
import { renderEditorialOG } from "@/lib/og";
import type { Publication } from "@/types";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pub = await serverFetchBackend<Publication>(`/api/publications/${encodeURIComponent(slug)}?type=research`, 60);
  const authors = (pub?.contributors || []).map((c) => c.member?.name).filter(Boolean).join(", ");
  return renderEditorialOG({
    eyebrow: pub?.category?.name || "Research",
    title: pub?.title || slug,
    subtitle: pub?.excerpt || "Technical research publication from PayTrizz Research.",
    meta: authors || `${pub?.reading_minutes || 1} min read`,
  });
}
