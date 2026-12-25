import { serverFetchBackend } from "@/lib/api/bff";
import { renderEditorialOG } from "@/lib/og";
import type { Publication } from "@/types";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pub = await serverFetchBackend<Publication>(`/api/publications/${encodeURIComponent(slug)}?type=newsroom`, 60);
  return renderEditorialOG({
    eyebrow: pub?.category?.name || "Newsroom",
    title: pub?.title || slug,
    subtitle: pub?.excerpt || "Lab dispatch from PayTrizz Research.",
    meta: `${pub?.reading_minutes || 1} min read · PayTrizz Research`,
  });
}
