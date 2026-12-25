import { buildPageMetadata, requireActivePage } from "@/lib/seo";
import { parseJsonSetting } from "@/lib/utils/format";
import { sanitizeRichHTML } from "@/lib/utils/sanitize";
import { SplitPillButton } from "@/components/shared/SplitPillButton";

export async function generateMetadata() {
  return buildPageMetadata("about", {
    title: "About",
    description: "About PayTrizz Research: our mission, research pillars, and engineering discipline.",
    path: "/about",
  });
}

export default async function AboutPage() {
  const page = await requireActivePage("about");
  const sections = page?.sections || [];

  const heroSec = sections.find((s) => s.key === "hero" || s.type === "hero");
  const heroPayload =
    heroSec && typeof heroSec.content_json === "string"
      ? parseJsonSetting<Record<string, unknown>>(heroSec.content_json, {})
      : (heroSec?.content_json as Record<string, unknown> | null) || {};
  const bodySections = sections.filter((s) => s !== heroSec);

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-5xl space-y-14">
      <div className="space-y-5 max-w-3xl">
        <span className="eyebrow-label">
          {String(heroPayload.eyebrow || "About PayTrizz Research")}
        </span>
        <h1 className="font-serif text-4xl sm:text-6xl text-[#1D2023] tracking-tight leading-[1.06]">
          {String(heroPayload.headline || page?.title || "Where open AI research meets production craft.")}
        </h1>
        <p className="text-lg text-[#5A6068] leading-relaxed">
          {String(
            heroPayload.description ||
              "We operate as a focused research and applied engineering lab, releasing open-weight models, publishing honest benchmarks, and partnering with teams to ship dependable software."
          )}
        </p>
      </div>

      {bodySections.length > 0 ? (
        <div className="space-y-8">
          {bodySections.map((s) => {
            const payload =
              typeof s.content_json === "string"
                ? parseJsonSetting<Record<string, unknown>>(s.content_json, {})
                : (s.content_json as Record<string, unknown> | null) || {};
            const body = String(payload.html || payload.body || payload.description || payload.text || "");
            const looksLikeHTML = s.type === "richtext" || /<\/?[a-z][\s\S]*>/i.test(body);
            return (
              <div key={s.id} className="rounded-2xl border border-[#E5E2D9] bg-white p-7 sm:p-10 space-y-4">
                <span className="eyebrow-label">{s.title || s.key}</span>
                {looksLikeHTML ? (
                  <div
                    className="editorial-prose"
                    dangerouslySetInnerHTML={{ __html: sanitizeRichHTML(body) }}
                  />
                ) : (
                  <p className="text-[#2A2E33] leading-relaxed whitespace-pre-line">{body}</p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-7 space-y-3">
            <span className="eyebrow-label">01 · Open Models</span>
            <h2 className="font-serif text-2xl text-[#1D2023]">Reproducible AI</h2>
            <p className="text-sm text-[#5A6068]">Compact, well-evaluated models designed to run reliably on real hardware without opaque APIs.</p>
          </div>
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-7 space-y-3">
            <span className="eyebrow-label">02 · Applied Work</span>
            <h2 className="font-serif text-2xl text-[#1D2023]">End-to-End Systems</h2>
            <p className="text-sm text-[#5A6068]">Full-stack web platforms, distributed backends, and product architecture built for longevity.</p>
          </div>
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-7 space-y-3">
            <span className="eyebrow-label">03 · Transparency</span>
            <h2 className="font-serif text-2xl text-[#1D2023]">Shared Attribution</h2>
            <p className="text-sm text-[#5A6068]">Every publication, model, and case study credits the researchers and engineers who built it.</p>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-[#1D2023] text-white p-8 sm:p-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h2 className="font-serif text-3xl text-white">Work with the lab</h2>
          <p className="text-white/70 text-sm sm:text-base">
            Collaborate on AI research, custom model adaptation, or production software engineering.
          </p>
        </div>
        <SplitPillButton href="/contact" variant="light">
          Start a Conversation
        </SplitPillButton>
      </div>
    </div>
  );
}
