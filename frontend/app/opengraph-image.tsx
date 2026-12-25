import { renderEditorialOG } from "@/lib/og";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return renderEditorialOG({
    eyebrow: "AI Research Lab",
    title: "Open intelligence, engineered for the real world.",
    subtitle: "Open-weight AI models, technical research notes, and production software systems.",
    meta: "PayTrizz Research",
  });
}
