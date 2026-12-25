import React from "react";
import { Navbar } from "@/components/public/Navbar";
import { Footer } from "@/components/public/Footer";
import { SafeEmailLink } from "@/components/public/SafeEmailLink";
import { JsonLd } from "@/components/shared/JsonLd";
import { serverFetchBackend } from "@/lib/api/bff";
import { getPublicSettingsMap } from "@/lib/settings";
import { buildOrganizationJsonLd, resolveMediaUrl } from "@/lib/seo";
import type { PageRecord, SocialLink } from "@/types";

export const dynamic = "force-dynamic";

const NAV_PAGE_KEYS = ["models", "work", "research", "newsroom", "team", "about", "contact", "privacy", "terms"];

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [settings, socials, ...pageResults] = await Promise.all([
    getPublicSettingsMap(),
    serverFetchBackend<SocialLink[]>("/api/socials", 120),
    ...NAV_PAGE_KEYS.map((k) => serverFetchBackend<PageRecord>(`/api/pages/${k}`, 0)),
  ]);
  const pages = pageResults.filter((p): p is PageRecord => Boolean(p));
  const backendReachable = Object.keys(settings).length > 0;

  const siteName = settings.site_name || "PayTrizz Research";
  const isMaintenance = String(settings.maintenance_mode || "").toLowerCase() === "true";

  if (isMaintenance) {
    const logo = resolveMediaUrl(settings.logo_url);
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F6F2] text-[#1D2023] px-6 text-center">
        <div className="max-w-lg rounded-3xl border border-[#E5E2D9] bg-white p-10 shadow-sm space-y-5">
          <div className="inline-flex items-center justify-center gap-2.5">
            {logo ? (
              <img src={logo} alt={siteName} className="h-9 w-auto object-contain" />
            ) : (
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-[#1D2023]">
                <span className="h-4 w-4 bg-[#FCCF00]" />
              </span>
            )}
            <span className="font-serif text-2xl font-medium tracking-tight">{siteName}</span>
          </div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#5A6068]">
            Scheduled Maintenance
          </div>
          <h1 className="font-serif text-3xl font-normal tracking-tight">
            We will be right back.
          </h1>
          <p className="text-sm text-[#5A6068] leading-relaxed">
            Our public site is temporarily offline while we deploy improvements and verify research systems.
            Thank you for your patience.
          </p>
          {settings.contact_email && (
            <p className="pt-2 font-mono text-xs text-[#5A6068]">
              Contact:{" "}
              <SafeEmailLink
                email={settings.contact_email}
                className="text-[#1D2023] underline underline-offset-4"
              />
            </p>
          )}
        </div>
      </div>
    );
  }

  // If backend is reachable and all pages return 404 (disabled), pass [] so nav/footer hide disabled links
  const activePageKeys = backendReachable
    ? pages.filter((p) => p.is_active !== false).map((p) => p.key)
    : pages.length > 0
      ? pages.filter((p) => p.is_active !== false).map((p) => p.key)
      : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-[#1D2023]">
      <JsonLd data={buildOrganizationJsonLd(settings, socials || [])} />
      <Navbar
        siteName={siteName}
        logoUrl={settings.logo_url}
        activePageKeys={activePageKeys}
      />
      <main className="flex-1">{children}</main>
      <Footer
        siteName={siteName}
        logoDarkUrl={settings.logo_dark_url}
        logoUrl={settings.logo_url}
        tagline={settings.site_tagline}
        copyright={settings.footer_copyright}
        contactEmail={settings.contact_email || "hello@paytrizz.com"}
        contactPhone={settings.contact_phone}
        contactAddress={settings.contact_address}
        activePageKeys={activePageKeys}
        socials={socials || []}
        turnstileEnabled={String(settings.feature_turnstile) === "true"}
      />
    </div>
  );
}
