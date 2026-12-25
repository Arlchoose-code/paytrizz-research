import { serverFetchBackend } from "@/lib/api/bff";
import { renderEditorialOG } from "@/lib/og";
import type { AIModel } from "@/types";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const model = await serverFetchBackend<AIModel>(`/api/models/${encodeURIComponent(slug)}`, 60);
  return renderEditorialOG({
    eyebrow: model?.version ? `Model · ${model.version}` : "AI Model",
    title: model?.name || slug,
    subtitle: model?.summary || "Open-weight AI model release card from PayTrizz Research.",
    meta: [model?.params_label, model?.size_label, model?.license].filter(Boolean).join(" · ") || "PayTrizz Research",
  });
}
