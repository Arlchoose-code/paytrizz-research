import { serverFetchBackend } from "@/lib/api/bff";
import { renderEditorialOG } from "@/lib/og";
import type { MemberProfileBundle } from "@/types";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bundle = await serverFetchBackend<MemberProfileBundle>(`/api/team/${encodeURIComponent(slug)}`, 60);
  const m = bundle?.member;
  return renderEditorialOG({
    eyebrow: m?.focus_area || "Team Member",
    title: m?.name || slug,
    subtitle: m?.role_title || "Researcher & Engineer at PayTrizz Research.",
    meta: m?.skills?.slice(0, 4).join(" · ") || "PayTrizz Research",
  });
}
