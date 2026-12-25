import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildPageMetadata } from "@/lib/seo";
import { parseJsonSetting } from "@/lib/utils/format";
import { SplitPillButton } from "@/components/shared/SplitPillButton";
import { formatDate, initialsOf } from "@/lib/utils/format";
import type { AIModel, PageRecord, PaginatedData, Publication, TeamMember, WorkProject } from "@/types";

export async function generateMetadata() {
  return buildPageMetadata("home", {
    title: "AI Research & Applied Engineering Lab",
    description:
      "Independent AI research lab building open-weight language models, technical publications, and production software systems.",
    path: "/",
  });
}

function getSectionContent(page: PageRecord | null, key: string): Record<string, string> | null {
  const sec = page?.sections?.find((s) => s.key === key && s.is_active !== false);
  if (!sec) return null;
  const raw =
    typeof sec.content_json === "string"
      ? parseJsonSetting<Record<string, unknown>>(sec.content_json, {})
      : (sec.content_json as Record<string, unknown> | null) || {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) out[k] = String(v ?? "");
  return out;
}

function isSectionHidden(page: PageRecord | null, key: string): boolean {
  const sec = page?.sections?.find((s) => s.key === key);
  return Boolean(sec && sec.is_active === false);
}

export default async function HomePage() {
  const [homePage, modelsRes, workRes, researchRes, newsRes, teamRes] = await Promise.all([
    serverFetchBackend<PageRecord>("/api/pages/home", 0),
    serverFetchBackend<PaginatedData<AIModel>>("/api/models?per_page=3", 60),
    serverFetchBackend<PaginatedData<WorkProject>>("/api/work?per_page=3", 60),
    serverFetchBackend<PaginatedData<Publication>>("/api/publications?type=research&per_page=3", 60),
    serverFetchBackend<PaginatedData<Publication>>("/api/publications?type=newsroom&per_page=2", 60),
    serverFetchBackend<PaginatedData<TeamMember>>("/api/team?per_page=4", 60),
  ]);

  const showHero = !isSectionHidden(homePage, "hero");
  const showManifesto = !isSectionHidden(homePage, "manifesto");
  const showCta = !isSectionHidden(homePage, "cta");

  const hero = getSectionContent(homePage, "hero");
  const manifesto = getSectionContent(homePage, "manifesto");
  const cta = getSectionContent(homePage, "cta");

  const models = modelsRes?.data || [];
  const projects = workRes?.data || [];
  const research = researchRes?.data || [];
  const news = newsRes?.data || [];
  const team = teamRes?.data || [];

  const flagship = models[0];
  const featuredWork = projects[0];
  const moreWork = projects.slice(1, 3);

  const heroEyebrow = hero?.eyebrow || "AI Research & Applied Engineering Lab";
  const heroHeadline = hero?.headline || "";
  const heroSubheadline =
    hero?.subheadline ||
    "PayTrizz Research combines open-weight AI model development, peer-grade technical writing, and full-stack software engineering shipped to production.";
  const heroCtaLabel = hero?.primary_cta || "Explore Models";
  const heroCtaUrl = hero?.primary_cta_url || "/models";

  const thesisEyebrow = manifesto?.eyebrow || "Our Thesis";
  const thesisBody =
    manifesto?.body ||
    "Research only matters when it survives production. Every model we publish is paired with transparent evaluations, reproducible code, and the engineering craft behind real deployments.";

  const ctaEyebrow = cta?.eyebrow || "Collaborate";
  const ctaHeadline = cta?.headline || "Have a research problem or production build in mind?";
  const ctaDesc =
    cta?.description ||
    "Partner with our engineers and researchers to design reliable AI systems and full-stack web platforms.";
  const ctaLabel = cta?.cta_label || "Start a Conversation";
  const ctaUrl = cta?.cta_url || "/contact";

  return (
    <div>
      {/* Editorial Hero */}
      {showHero && (
      <section className="relative pt-28 sm:pt-36 pb-16 sm:pb-24 px-4 sm:px-6 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-45 [background-image:radial-gradient(#D4D0C5_1px,transparent_1px)] [background-size:28px_28px]" />
        <div className="relative mx-auto max-w-6xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-end">
            <div className={flagship ? "lg:col-span-8 space-y-6" : "lg:col-span-10 space-y-6"}>
              <span className="eyebrow-label">{heroEyebrow}</span>
              {heroHeadline ? (
                <h1 className="font-serif font-normal text-[clamp(2.8rem,6.5vw,5.4rem)] leading-[1.03] tracking-[-0.03em] text-[#1D2023]">
                  {heroHeadline}
                </h1>
              ) : (
                <h1 className="font-serif font-normal text-[clamp(2.8rem,6.5vw,5.4rem)] leading-[1.03] tracking-[-0.03em] text-[#1D2023]">
                  Open intelligence, engineered for the{" "}
                  <em className="italic underline decoration-[#FCCF00] decoration-4 underline-offset-8">
                    real world
                  </em>
                  .
                </h1>
              )}
              <p className="text-base sm:text-lg text-[#5A6068] max-w-2xl leading-relaxed">
                {heroSubheadline}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <SplitPillButton href={heroCtaUrl}>{heroCtaLabel}</SplitPillButton>
                <Link
                  href="/work"
                  className="group btn-sweep btn-sweep-dark inline-flex items-center gap-1.5 rounded-full border border-[#D4D0C5] bg-white px-5 py-2.5 text-sm font-medium text-[#1D2023]"
                >
                  Selected Work <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-active:translate-x-0.5" />
                </Link>
              </div>
            </div>

            {flagship && (
            <div className="lg:col-span-4">
              <Link
                href={`/models/${flagship.slug}`}
                className="editorial-card group block rounded-2xl bg-[#1D2023] text-white p-6 border border-[#2A2E33] shadow-xl hover:border-[#FCCF00] active:border-[#FCCF00]"
              >
                <div className="flex items-center justify-between mb-5">
                  <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#FCCF00]">
                    <span className="inline-block h-1.5 w-1.5 bg-[#FCCF00]" />
                    Latest Release
                  </span>
                  {flagship.version && (
                    <span className="font-mono text-xs text-white/50">
                      {flagship.version}
                    </span>
                  )}
                </div>
                <div className="font-serif text-3xl text-white mb-2">
                  {flagship.name}
                </div>
                {flagship.summary && (
                  <p className="text-sm text-white/70 line-clamp-3 mb-5">
                    {flagship.summary}
                  </p>
                )}
                <div className="flex items-center justify-between border-t border-white/10 pt-4 font-mono text-xs text-white/60">
                  <span>{flagship.params_label || flagship.license || "Model Release"}</span>
                  <span className="text-[#FCCF00] inline-flex items-center gap-1 transition-transform duration-300 group-hover:translate-x-1">
                    Model card ↗
                  </span>
                </div>
              </Link>
            </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Manifesto Band */}
      {showManifesto && (
      <section className="border-y border-[#E5E2D9] bg-[#FAFAF7] py-16 sm:py-20 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="md:col-span-4 space-y-5">
            <span className="eyebrow-label">{thesisEyebrow}</span>
            <figure className="space-y-2.5">
              <div className="overflow-hidden rounded-2xl border border-[#E5E2D9] bg-[#1D2023]">
                <img
                  src={manifesto?.image_url || "/images/thesis-editorial.jpg"}
                  alt={manifesto?.image_caption || "PayTrizz Research editorial visual"}
                  width={1200}
                  height={900}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
              <figcaption className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5A6068]">
                {manifesto?.image_caption || "FIG 01 · RESEARCH TO PRODUCTION"}
              </figcaption>
            </figure>
          </div>
          <div className="md:col-span-8 space-y-5">
            <p className="font-serif text-2xl sm:text-3xl leading-snug text-[#1D2023]">
              {thesisBody}
            </p>
            {manifesto?.pull && (
              <p className="font-mono text-xs uppercase tracking-wider text-[#5A6068]">
                {manifesto.pull}
              </p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-4 border-t border-[#E5E2D9]">
              <div>
                <div className="font-serif text-3xl text-[#1D2023]">{modelsRes?.total ?? models.length}</div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068] mt-1">Open Models</div>
              </div>
              <div>
                <div className="font-serif text-3xl text-[#1D2023]">{workRes?.total ?? projects.length}</div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068] mt-1">Shipped Systems</div>
              </div>
              <div>
                <div className="font-serif text-3xl text-[#1D2023]">{researchRes?.total ?? research.length}</div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068] mt-1">Publications</div>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* Featured Case Study + Research Split */}
      {(featuredWork || research.length > 0) && (
      <section className="py-16 sm:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="eyebrow-label mb-3 block">Applied Engineering</span>
              <h2 className="font-serif text-3xl sm:text-5xl text-[#1D2023]">
                Systems built in the field
              </h2>
            </div>
            <Link href="/work" className="font-mono text-xs uppercase tracking-widest text-[#1D2023] underline decoration-[#FCCF00] decoration-2 underline-offset-4 hover:bg-[#FFF5C2] active:bg-[#FFF5C2] px-1 transition-colors">
              View All Work ↗
            </Link>
          </div>

          {featuredWork && (
            <Link
              href={`/work/${featuredWork.slug}`}
              className="editorial-card group grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-[#E5E2D9] bg-white hover:border-[#1D2023] active:border-[#1D2023]"
            >
              <div className="lg:col-span-6 bg-[#1D2023] min-h-[260px] flex items-center justify-center overflow-hidden">
                {featuredWork.cover_media?.path_medium || featuredWork.cover_media?.path_original ? (
                  <img
                    src={featuredWork.cover_media.path_medium || featuredWork.cover_media.path_original}
                    alt={featuredWork.title}
                    className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                ) : (
                  <div className="p-10 text-center space-y-2">
                    <span className="inline-block h-3 w-3 bg-[#FCCF00]" />
                    <div className="font-serif text-3xl text-white">{featuredWork.title}</div>
                    <div className="font-mono text-xs text-white/50 uppercase tracking-widest">
                      {featuredWork.client_name || "Case Study"}
                    </div>
                  </div>
                )}
              </div>
              <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
                    {featuredWork.category?.name && (
                      <span className="rounded-full bg-[#FFF5C2] px-2.5 py-0.5 text-[#1D2023]">
                        {featuredWork.category.name}
                      </span>
                    )}
                    {featuredWork.client_name && <span>{featuredWork.client_name}</span>}
                  </div>
                  <h3 className="font-serif text-3xl text-[#1D2023] group-hover:underline decoration-[#FCCF00] decoration-2 underline-offset-4">
                    {featuredWork.title}
                  </h3>
                  <p className="text-[#5A6068] leading-relaxed">{featuredWork.excerpt}</p>
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-[#E5E2D9] font-mono text-xs">
                  <span className="text-[#5A6068]">
                    {featuredWork.contributors?.length
                      ? `${featuredWork.contributors.length} ${featuredWork.contributors.length === 1 ? "contributor" : "contributors"}`
                      : "Full-Stack Case Study"}
                  </span>
                  <span className="text-[#1D2023] font-semibold group-hover:translate-x-0.5 transition-transform">
                    Read Case Study ↗
                  </span>
                </div>
              </div>
            </Link>
          )}

          {moreWork.length > 0 && (
            <div className={`grid grid-cols-1 ${moreWork.length > 1 ? "md:grid-cols-2" : ""} gap-6`}>
              {moreWork.map((w) => {
                const wCover = w.cover_media?.path_medium || w.cover_media?.path_original;
                return (
                  <Link
                    key={w.id}
                    href={`/work/${w.slug}`}
                    className="editorial-card group rounded-2xl overflow-hidden border border-[#E5E2D9] bg-white flex flex-col hover:border-[#1D2023] active:border-[#1D2023]"
                  >
                    <div className="aspect-[16/10] bg-[#1D2023] flex items-center justify-center overflow-hidden">
                      {wCover ? (
                        <img
                          src={wCover}
                          alt={w.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      ) : (
                        <div className="p-8 text-center space-y-2">
                          <span className="inline-block h-2.5 w-2.5 bg-[#FCCF00]" />
                          <div className="font-serif text-2xl text-white">{w.title}</div>
                          <div className="font-mono text-[11px] text-white/50 uppercase tracking-widest">
                            {w.client_name || "Case Study"}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
                          {w.category?.name && (
                            <span className="rounded-full bg-[#FFF5C2] px-2.5 py-0.5 text-[#1D2023]">
                              {w.category.name}
                            </span>
                          )}
                          {w.client_name && <span>{w.client_name}</span>}
                        </div>
                        <h3 className="font-serif text-2xl text-[#1D2023] group-hover:underline decoration-[#FCCF00] decoration-2 underline-offset-4">
                          {w.title}
                        </h3>
                        <p className="text-sm text-[#5A6068] line-clamp-2 leading-relaxed">{w.excerpt}</p>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-[#E5E2D9] font-mono text-xs">
                        <span className="text-[#5A6068]">
                          {w.contributors?.length
                            ? `${w.contributors.length} ${w.contributors.length === 1 ? "contributor" : "contributors"}`
                            : "Case Study"}
                        </span>
                        <span className="text-[#1D2023] font-semibold group-hover:translate-x-0.5 transition-transform">
                          Read Case Study ↗
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {research.length > 0 && (
            <div className="pt-8 border-t border-[#E5E2D9] space-y-6">
              <div className="flex items-end justify-between gap-4">
                <span className="eyebrow-label">Research &amp; Technical Reports</span>
                <Link
                  href="/research"
                  className="font-mono text-xs uppercase tracking-widest text-[#1D2023] underline decoration-[#FCCF00] decoration-2 underline-offset-4 hover:bg-[#FFF5C2] active:bg-[#FFF5C2] px-1 transition-colors"
                >
                  All Research ↗
                </Link>
              </div>
              <div className={`grid grid-cols-1 ${research.length > 1 ? "md:grid-cols-2" : ""} gap-6`}>
                {research.slice(0, 2).map((pub) => (
                  <Link
                    key={pub.id}
                    href={`/research/${pub.slug}`}
                    className="editorial-card group rounded-2xl border border-[#E5E2D9] bg-white p-7 flex flex-col justify-between gap-5 hover:border-[#1D2023] active:border-[#1D2023]"
                  >
                    <div className="space-y-3">
                      <span className="eyebrow-label">Research · {pub.reading_minutes} min read</span>
                      <h3 className="font-serif text-2xl sm:text-3xl text-[#1D2023] group-hover:underline decoration-[#FCCF00] decoration-2 underline-offset-4">
                        {pub.title}
                      </h3>
                      <p className="text-sm sm:text-base text-[#5A6068] line-clamp-3 max-w-3xl">{pub.excerpt}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono text-[#5A6068] pt-3 border-t border-[#E5E2D9]">
                      <span>{formatDate(pub.published_at || pub.created_at)}</span>
                      <span className="text-[#1D2023] font-semibold group-hover:translate-x-0.5 transition-transform">Read paper ↗</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      )}

      {/* Dark Showcase Strip for Models */}
      {models.length > 0 && (
        <section className="bg-[#1D2023] text-white py-16 sm:py-24 px-4 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#FCCF00] mb-3">
                  <span className="inline-block h-1.5 w-1.5 bg-[#FCCF00]" />
                  Open-Weight Releases
                </span>
                <h2 className="font-serif text-3xl sm:text-5xl text-white">Models built for utility</h2>
              </div>
              <Link href="/models" className="font-mono text-xs uppercase tracking-widest text-[#FCCF00] hover:underline">
                All Models ↗
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {models.map((m) => (
                <Link
                  key={m.id}
                  href={`/models/${m.slug}`}
                  className="editorial-card group rounded-2xl border border-white/10 bg-white/[0.04] p-6 flex flex-col justify-between gap-6 hover:border-[#FCCF00] active:border-[#FCCF00]"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between font-mono text-[11px] text-white/50">
                      <span>{m.version || "v1.0"}</span>
                      <span className="text-[#FCCF00]">{m.license || "Open"}</span>
                    </div>
                    <h3 className="font-serif text-2xl text-white">{m.name}</h3>
                    <p className="text-sm text-white/65 line-clamp-3">{m.summary}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-3 border-t border-white/10 font-mono text-[11px] text-white/70">
                    {m.params_label && <span className="rounded-full border border-white/15 px-2.5 py-0.5">{m.params_label}</span>}
                    {m.context_label && <span className="rounded-full border border-white/15 px-2.5 py-0.5">{m.context_label}</span>}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Team + Newsroom */}
      <section className="py-16 sm:py-24 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-16">
          {team.length > 0 && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <span className="eyebrow-label mb-3 block">The Lab</span>
                  <h2 className="font-serif text-3xl sm:text-4xl text-[#1D2023]">Researchers & Engineers</h2>
                </div>
                <Link href="/team" className="font-mono text-xs uppercase tracking-widest text-[#1D2023] underline decoration-[#FCCF00] decoration-2 underline-offset-4 hover:bg-[#FFF5C2] active:bg-[#FFF5C2] px-1 transition-colors">
                  Meet the Team ↗
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {team.map((member) => {
                  const img = member.avatar_media?.path_medium || member.avatar_media?.path_original;
                  return (
                    <Link
                      key={member.id}
                      href={`/team/${member.slug}`}
                      className="editorial-card group rounded-2xl border border-[#E5E2D9] bg-white overflow-hidden hover:border-[#1D2023] active:border-[#1D2023]"
                    >
                      <div className="aspect-square bg-[#1D2023] flex items-center justify-center overflow-hidden">
                        {img ? (
                          <img src={img} alt={member.name} className="h-full w-full object-cover object-top group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <span className="font-serif text-4xl text-[#FCCF00]">{initialsOf(member.name)}</span>
                        )}
                      </div>
                      <div className="p-4 space-y-1">
                        <div className="font-serif text-lg text-[#1D2023]">{member.name}</div>
                        <div className="text-xs text-[#5A6068]">{member.role_title}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {news.length > 0 && (
            <div className={team.length > 0 ? "border-t border-[#E5E2D9] pt-14 space-y-6" : "space-y-6"}>
              <div className="flex items-end justify-between">
                <span className="eyebrow-label">Newsroom</span>
                <Link href="/newsroom" className="font-mono text-xs uppercase tracking-widest text-[#1D2023] underline decoration-[#FCCF00] decoration-2 underline-offset-4 hover:bg-[#FFF5C2] active:bg-[#FFF5C2] px-1 transition-colors">
                  All Dispatches ↗
                </Link>
              </div>
              <div className="divide-y divide-[#E5E2D9]">
                {news.map((item) => (
                  <Link
                    key={item.id}
                    href={`/newsroom/${item.slug}`}
                    className="group py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:px-2 transition-all duration-200"
                  >
                    <div className="space-y-1">
                      <div className="font-serif text-xl sm:text-2xl text-[#1D2023] group-hover:underline decoration-[#FCCF00] decoration-2 underline-offset-4">
                        {item.title}
                      </div>
                      <p className="text-sm text-[#5A6068] max-w-2xl">{item.excerpt}</p>
                    </div>
                    <span className="font-mono text-xs text-[#5A6068] shrink-0 group-hover:text-[#1D2023]">
                      {formatDate(item.published_at || item.created_at)} ↗
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Collaborate CTA Banner (CMS-wired) */}
          {showCta && (
          <div className="rounded-3xl border border-[#1D2023] bg-[#1D2023] text-white p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#FCCF00]">
                <span className="inline-block h-1.5 w-1.5 bg-[#FCCF00]" />
                {ctaEyebrow}
              </span>
              <h2 className="font-serif text-2xl sm:text-4xl text-white leading-tight">
                {ctaHeadline}
              </h2>
              <p className="text-sm text-white/70 leading-relaxed">{ctaDesc}</p>
            </div>
            <SplitPillButton href={ctaUrl}>{ctaLabel}</SplitPillButton>
          </div>
          )}
        </div>
      </section>
    </div>
  );
}
