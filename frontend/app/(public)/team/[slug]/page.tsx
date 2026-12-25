import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, FileText, MapPin } from "lucide-react";
import { serverFetchBackend } from "@/lib/api/bff";
import { buildBreadcrumbJsonLd, buildPageMetadata, requireActivePage, resolveSiteUrl } from "@/lib/seo";
import { getPublicSettingsMap } from "@/lib/settings";
import { safeHref, sanitizeRichHTML } from "@/lib/utils/sanitize";
import { SocialIcon } from "@/components/shared/SocialIcon";
import {
  computeTotalExperienceLabel,
  formatDate,
  formatExperienceDuration,
  initialsOf,
} from "@/lib/utils/format";
import { PageViewTracker } from "@/components/public/PageViewTracker";
import { JsonLd } from "@/components/shared/JsonLd";
import type { MemberProfileBundle } from "@/types";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bundle = await serverFetchBackend<MemberProfileBundle>(`/api/team/${encodeURIComponent(slug)}`, 0);
  if (!bundle?.member) return {};
  const plainBio = (bundle.member.bio || "").replace(/<[^>]+>/g, " ").trim().slice(0, 160);
  return buildPageMetadata(`team:${slug}`, {
    title: bundle.member.name,
    description: plainBio || `${bundle.member.name} | ${bundle.member.role_title || "PayTrizz Research"}`,
    path: `/team/${slug}`,
    ogImage: bundle.member.avatar_media?.path_medium || bundle.member.avatar_media?.path_original,
  });
}

export default async function TeamMemberDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireActivePage("team");
  const [bundle, settings] = await Promise.all([
    serverFetchBackend<MemberProfileBundle>(`/api/team/${encodeURIComponent(slug)}`, 0),
    getPublicSettingsMap(),
  ]);
  if (!bundle?.member) notFound();

  const { member, models = [], work = [], publications = [] } = bundle;
  const img = member.avatar_media?.path_medium || member.avatar_media?.path_original;
  const totalExpLabel = computeTotalExperienceLabel(member.experiences);
  const bioIsHTML = /<\/?[a-z][\s\S]*>/i.test(member.bio || "");
  const hasStats = models.length > 0 || work.length > 0 || publications.length > 0;
  const hasExp = Boolean(member.experiences && member.experiences.length > 0);
  const hasEdu = Boolean(member.educations && member.educations.length > 0);
  const siteUrl = resolveSiteUrl(settings);
  const siteName = settings.site_name || "PayTrizz Research";

  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: member.name,
    jobTitle: member.role_title || undefined,
    image: img ? (img.startsWith("http") ? img : `${siteUrl}${img}`) : undefined,
    url: `${siteUrl}/team/${slug}`,
    worksFor: { "@type": "Organization", name: siteName },
    sameAs: member.links?.map((l) => l.url).filter(Boolean) || undefined,
    knowsAbout: member.skills || undefined,
  };
  const breadcrumb = buildBreadcrumbJsonLd(siteUrl, [
    { name: "Home", path: "/" },
    { name: "Team", path: "/team" },
    { name: member.name, path: `/team/${slug}` },
  ]);

  return (
    <div className="pt-28 pb-20 px-4 sm:px-6 mx-auto max-w-5xl space-y-12">
      <PageViewTracker entityType="team" entitySlug={slug} />
      <JsonLd data={personJsonLd} />
      <JsonLd data={breadcrumb} />
      <Link href="/team" className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#5A6068] hover:text-[#1D2023]">
        <ArrowLeft className="h-3.5 w-3.5" /> Team
      </Link>

      {/* Compact Identity Header + Full-Width About & Skills */}
      <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-8 lg:p-10 space-y-7">
        <div className="flex flex-col sm:flex-row items-start gap-6">
          <div className="h-32 w-32 sm:h-36 sm:w-36 shrink-0 rounded-2xl overflow-hidden bg-[#1D2023] flex items-center justify-center ring-1 ring-[#E5E2D9]">
            {img ? (
              <img src={img} alt={member.name} className="h-full w-full object-cover object-top" />
            ) : (
              <span className="font-serif text-5xl text-[#FCCF00]">{initialsOf(member.name)}</span>
            )}
          </div>

          <div className="flex-1 min-w-0 w-full space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                {member.focus_area && <span className="eyebrow-label block">{member.focus_area}</span>}
                <h1 className="font-serif text-3xl sm:text-5xl text-[#1D2023] tracking-tight leading-[1.08]">
                  {member.name}
                </h1>
                {member.role_title && (
                  <p className="text-base sm:text-lg font-medium text-[#2A2E33]">{member.role_title}</p>
                )}
              </div>

              {hasStats && (
                <div className="inline-grid grid-cols-3 gap-4 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] px-4 py-2.5 text-center shrink-0 self-start">
                  <div>
                    <div className="font-serif text-lg leading-none text-[#1D2023]">{models.length}</div>
                    <div className="font-mono text-[9px] uppercase tracking-wider text-[#5A6068] mt-1">Models</div>
                  </div>
                  <div>
                    <div className="font-serif text-lg leading-none text-[#1D2023]">{work.length}</div>
                    <div className="font-mono text-[9px] uppercase tracking-wider text-[#5A6068] mt-1">Work</div>
                  </div>
                  <div>
                    <div className="font-serif text-lg leading-none text-[#1D2023]">{publications.length}</div>
                    <div className="font-mono text-[9px] uppercase tracking-wider text-[#5A6068] mt-1">Papers</div>
                  </div>
                </div>
              )}
            </div>

            {(member.location || totalExpLabel || (member.is_cv_public && member.cv_media?.path_original)) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {member.location && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E2D9] bg-[#FAFAF7] px-3 py-1 text-xs text-[#2A2E33]">
                    <MapPin className="h-3.5 w-3.5 text-[#D4A700] shrink-0" />
                    <span>{member.location}</span>
                  </span>
                )}
                {totalExpLabel && (
                  <span className="inline-flex items-center rounded-full bg-[#FFF5C2] border border-[#FCCF00] px-3 py-1 font-mono text-[10px] uppercase tracking-wider font-semibold text-[#1D2023]">
                    {totalExpLabel}
                  </span>
                )}
                {member.is_cv_public && member.cv_media?.path_original && (
                  <a
                    href={safeHref(member.cv_media.path_original)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1D2023] px-3.5 py-1 text-xs font-semibold text-[#FCCF00] hover:bg-[#2A2E33] transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5" /> Download CV (PDF)
                  </a>
                )}
              </div>
            )}

            {member.links && member.links.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {member.links.map((lk) => (
                  <a
                    key={lk.id || lk.url}
                    href={safeHref(lk.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-[#D4D0C5] bg-[#FAFAF7] px-3.5 py-1.5 text-xs font-medium text-[#1D2023] hover:border-[#FCCF00] hover:bg-[#FFF5C2] transition-colors"
                  >
                    <SocialIcon platform={lk.platform} className="h-3.5 w-3.5 shrink-0" />
                    <span>{lk.label || lk.platform}</span>
                    <ExternalLink className="h-3 w-3 opacity-60" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {member.bio && (
          <div className="border-t border-[#E5E2D9] pt-7 space-y-3">
            <span className="eyebrow-label block">About</span>
            <div className="max-w-3xl">
              {bioIsHTML ? (
                <div
                  className="editorial-prose text-sm sm:text-base"
                  dangerouslySetInnerHTML={{ __html: sanitizeRichHTML(member.bio) }}
                />
              ) : (
                <p className="text-sm sm:text-base text-[#2A2E33] leading-relaxed whitespace-pre-line">{member.bio}</p>
              )}
            </div>
          </div>
        )}

        {member.skills && member.skills.length > 0 && (
          <div className="border-t border-[#E5E2D9] pt-7 space-y-3">
            <span className="eyebrow-label block">Skills &amp; Expertise</span>
            <div className="flex flex-wrap gap-2">
              {member.skills.map((skill) => (
                <span key={skill} className="rounded-full border border-[#D4D0C5] bg-[#FAFAF7] px-3 py-1 font-mono text-xs text-[#1D2023]">
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Auto-Linked Contributions */}
      {(models.length > 0 || work.length > 0 || publications.length > 0) && (
        <section className="space-y-8">
          {models.length > 0 && (
            <div className="space-y-3">
              <span className="eyebrow-label">AI Models</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {models.map((m) => (
                  <Link key={m.id} href={`/models/${m.slug}`} className="editorial-card rounded-xl bg-[#1D2023] text-white p-5 hover:ring-2 hover:ring-[#FCCF00]">
                    <div className="font-mono text-[10px] uppercase text-[#FCCF00]">{m.version || "Model"}</div>
                    <div className="font-serif text-2xl mt-1">{m.name}</div>
                    <p className="text-xs text-white/65 mt-1 line-clamp-2">{m.summary}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {work.length > 0 && (
            <div className="space-y-3">
              <span className="eyebrow-label">Applied Work</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {work.map((w) => (
                  <Link key={w.id} href={`/work/${w.slug}`} className="editorial-card rounded-xl border border-[#E5E2D9] bg-white p-5 hover:border-[#1D2023]">
                    <div className="font-mono text-[10px] uppercase text-[#5A6068]">{w.client_name || "Project"}</div>
                    <div className="font-serif text-xl text-[#1D2023] mt-1">{w.title}</div>
                    <p className="text-xs text-[#5A6068] mt-1 line-clamp-2">{w.excerpt}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {publications.length > 0 && (
            <div className="space-y-3">
              <span className="eyebrow-label">Publications & Notes</span>
              <div className="divide-y divide-[#E5E2D9] rounded-xl border border-[#E5E2D9] bg-white px-5">
                {publications.map((p) => (
                  <Link key={p.id} href={`/${p.type === "newsroom" ? "newsroom" : "research"}/${p.slug}`} className="flex items-center justify-between gap-4 py-4 hover:underline decoration-[#FCCF00] decoration-2">
                    <span className="font-serif text-lg text-[#1D2023]">{p.title}</span>
                    <span className="font-mono text-[11px] uppercase text-[#5A6068] shrink-0">{p.type}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Experience & Education */}
      {(hasExp || hasEdu) && (
      <div className={hasExp && hasEdu ? "grid grid-cols-1 md:grid-cols-2 gap-6" : "grid grid-cols-1 gap-6"}>
        {hasExp && (
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-4">
            <span className="eyebrow-label">Experience</span>
            <ul className="space-y-5">
              {member.experiences!.map((exp, i) => {
                const dur = formatExperienceDuration(exp.start_date, exp.end_date, exp.is_current);
                return (
                  <li key={exp.id || i} className="border-l-2 border-[#FCCF00] pl-4 space-y-1">
                    <div className="font-medium text-[#1D2023]">{exp.position}</div>
                    <div className="text-sm text-[#5A6068]">{exp.company}{exp.location ? ` · ${exp.location}` : ""}</div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#8E939A]">
                      <span>
                        {exp.start_date ? formatDate(exp.start_date, { year: "numeric", month: "short" }) : ""}
                        {" - "}
                        {exp.is_current ? "Present" : exp.end_date ? formatDate(exp.end_date, { year: "numeric", month: "short" }) : "Present"}
                      </span>
                      {dur && (
                        <span className="rounded-full bg-[#F7F6F2] px-2 py-0.5 text-[#1D2023] text-[10px]">
                          {dur}
                        </span>
                      )}
                    </div>
                    {exp.description && <p className="text-xs text-[#5A6068] pt-1 leading-relaxed">{exp.description}</p>}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {hasEdu && (
          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-4">
            <span className="eyebrow-label">Education</span>
            <ul className="space-y-4">
              {member.educations!.map((ed, i) => (
                <li key={ed.id || i} className="border-l-2 border-[#E5E2D9] pl-4 space-y-1">
                  <div className="font-medium text-[#1D2023]">{ed.institution}</div>
                  <div className="text-sm text-[#5A6068]">{[ed.degree, ed.field_of_study].filter(Boolean).join(" in ")}</div>
                  <div className="font-mono text-[11px] text-[#8E939A]">
                    {ed.start_year} - {ed.end_year || "Present"}
                  </div>
                  {ed.description && <p className="text-xs text-[#5A6068] pt-1">{ed.description}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      )}

      {member.certificates && member.certificates.length > 0 && (
        <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-4">
          <span className="eyebrow-label">Certificates</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {member.certificates.map((cert, i) => (
              <div key={cert.id || i} className="rounded-xl border border-[#E5E2D9] p-4 flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-sm font-medium text-[#1D2023]">{cert.title}</div>
                  <div className="text-xs text-[#5A6068]">
                    {cert.issuer}
                    {cert.issued_at ? ` · ${formatDate(cert.issued_at, { year: "numeric", month: "short" })}` : ""}
                    {cert.expires_at ? ` (exp. ${formatDate(cert.expires_at, { year: "numeric", month: "short" })})` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {cert.media?.path_original && (
                    <a
                      href={safeHref(cert.media.path_original)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#D4D0C5] px-2.5 py-1 text-[11px] font-mono text-[#1D2023] hover:border-[#1D2023]"
                      title="View certificate file"
                    >
                      <FileText className="h-3 w-3" /> File
                    </a>
                  )}
                  {cert.credential_url && (
                    <a
                      href={safeHref(cert.credential_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-mono underline decoration-[#FCCF00] shrink-0"
                    >
                      Verify <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
