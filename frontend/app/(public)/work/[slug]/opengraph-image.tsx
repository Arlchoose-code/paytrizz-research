import { serverFetchBackend } from "@/lib/api/bff";
import { renderEditorialOG } from "@/lib/og";
import type { WorkProject } from "@/types";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await serverFetchBackend<WorkProject>(`/api/work/${encodeURIComponent(slug)}`, 60);
  return renderEditorialOG({
    eyebrow: item?.category?.name || "Applied Work",
    title: item?.title || slug,
    subtitle: item?.excerpt || "Applied engineering case study from PayTrizz Research.",
    meta: item?.client_name ? `Client: ${item.client_name}` : "PayTrizz Research",
  });
}
