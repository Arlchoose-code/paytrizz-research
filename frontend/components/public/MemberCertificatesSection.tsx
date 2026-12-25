"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ExternalLink, FileText, Search, X, ZoomIn } from "lucide-react";
import { formatDate } from "@/lib/utils/format";
import { safeHref } from "@/lib/utils/sanitize";
import type { MemberCertificate } from "@/types";

interface MemberCertificatesSectionProps {
  certificates: MemberCertificate[];
}

const INITIAL_LIMIT = 6;

function isImageMedia(cert: MemberCertificate): boolean {
  const mime = (cert.media?.mime || "").toLowerCase();
  if (mime.startsWith("image/")) return true;
  if (cert.media?.kind === "image") return true;
  const path = (cert.media?.path_medium || cert.media?.path_original || "").toLowerCase();
  return /\.(jpe?g|png|webp|avif|gif)(\?|$)/.test(path);
}

export function MemberCertificatesSection({ certificates }: MemberCertificatesSectionProps) {
  const [search, setSearch] = useState("");
  const [issuer, setIssuer] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const [activeCert, setActiveCert] = useState<MemberCertificate | null>(null);

  useEffect(() => {
    if (!activeCert) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveCert(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeCert]);

  const issuerStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of certificates) {
      const name = (c.issuer || "Other").trim();
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [certificates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certificates.filter((c) => {
      if (issuer !== "all" && (c.issuer || "Other").trim() !== issuer) return false;
      if (!q) return true;
      return (
        (c.title || "").toLowerCase().includes(q) ||
        (c.issuer || "").toLowerCase().includes(q)
      );
    });
  }, [certificates, issuer, search]);

  const visible = showAll ? filtered : filtered.slice(0, INITIAL_LIMIT);
  const showControls = certificates.length > INITIAL_LIMIT;

  const handleIssuerClick = (val: string) => {
    setIssuer(val);
    setShowAll(false);
  };

  const handleSearchChange = (val: string) => {
    setSearch(val);
    setShowAll(false);
  };

  const activeImageSrc = activeCert
    ? activeCert.media?.path_original || activeCert.media?.path_medium || ""
    : "";

  return (
    <section className="rounded-2xl border border-[#E5E2D9] bg-white p-6 sm:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="eyebrow-label">Certificates</span>
          <span className="rounded-full bg-[#F7F6F2] border border-[#E5E2D9] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#1D2023]">
            {certificates.length}
          </span>
        </div>

        {showControls && (
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search certificates or issuers..."
              className="h-9 w-full rounded-full border border-[#D4D0C5] bg-[#FAFAF7] pl-8.5 pr-3 text-xs text-[#1D2023] placeholder:text-[#8E939A] transition-colors focus:outline-none focus:border-[#1D2023]"
            />
          </div>
        )}
      </div>

      {showControls && issuerStats.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleIssuerClick("all")}
            className={`rounded-full px-3 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
              issuer === "all"
                ? "bg-[#1D2023] text-[#FCCF00] font-semibold"
                : "border border-[#E5E2D9] bg-[#FAFAF7] text-[#5A6068] hover:border-[#1D2023] hover:text-[#1D2023]"
            }`}
          >
            All ({certificates.length})
          </button>
          {issuerStats.map(([name, count]) => (
            <button
              key={name}
              type="button"
              onClick={() => handleIssuerClick(name)}
              className={`rounded-full px-3 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                issuer === name
                  ? "bg-[#1D2023] text-[#FCCF00] font-semibold"
                  : "border border-[#E5E2D9] bg-[#FAFAF7] text-[#5A6068] hover:border-[#1D2023] hover:text-[#1D2023]"
              }`}
            >
              {name} ({count})
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D4D0C5] bg-[#FAFAF7] py-10 px-4 text-center text-xs text-[#5A6068]">
          No certificates match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((cert, i) => {
            const hasMedia = Boolean(cert.media?.path_medium || cert.media?.path_original);
            const imgMode = hasMedia && isImageMedia(cert);
            const thumbSrc = cert.media?.path_medium || cert.media?.path_original || "";
            const fileHref = cert.media?.path_original || "";

            return (
              <div
                key={cert.id || `${cert.title}-${i}`}
                className="group rounded-xl border border-[#E5E2D9] bg-[#FAFAF7]/60 overflow-hidden flex flex-col justify-between transition-colors hover:border-[#1D2023]"
              >
                {imgMode && thumbSrc && (
                  <button
                    type="button"
                    onClick={() => setActiveCert(cert)}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFECE3] border-b border-[#E5E2D9] cursor-zoom-in block"
                    aria-label={`Preview certificate ${cert.title}`}
                  >
                    <img
                      src={safeHref(thumbSrc)}
                      alt={cert.title}
                      loading="lazy"
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-[#1D2023]/80 px-2.5 py-1 font-mono text-[10px] text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <ZoomIn className="h-3 w-3" /> Preview
                    </span>
                  </button>
                )}

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-medium text-[#1D2023] leading-snug line-clamp-2">
                      {cert.title}
                    </div>
                    <div className="text-xs text-[#5A6068]">
                      {cert.issuer}
                      {cert.issued_at
                        ? ` · ${formatDate(cert.issued_at, { year: "numeric", month: "short" })}`
                        : ""}
                      {cert.expires_at
                        ? ` (exp. ${formatDate(cert.expires_at, { year: "numeric", month: "short" })})`
                        : ""}
                    </div>
                  </div>

                  {(hasMedia || cert.credential_url) && (
                    <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[#E5E2D9]">
                      {imgMode ? (
                        <button
                          type="button"
                          onClick={() => setActiveCert(cert)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#D4D0C5] bg-white px-2.5 py-1 text-[11px] font-mono text-[#1D2023] hover:border-[#1D2023] transition-colors cursor-pointer"
                        >
                          <ZoomIn className="h-3 w-3" /> Preview
                        </button>
                      ) : fileHref ? (
                        <a
                          href={safeHref(fileHref)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#D4D0C5] bg-white px-2.5 py-1 text-[11px] font-mono text-[#1D2023] hover:border-[#1D2023] transition-colors"
                          title="View certificate file"
                        >
                          <FileText className="h-3 w-3" /> File
                        </a>
                      ) : null}

                      {cert.credential_url && (
                        <a
                          href={safeHref(cert.credential_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-mono font-medium text-[#1D2023] underline decoration-[#FCCF00] decoration-2 underline-offset-2 hover:bg-[#FFF5C2] px-1 transition-colors ml-auto"
                        >
                          Verify <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filtered.length > INITIAL_LIMIT && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-full border border-[#D4D0C5] bg-[#FAFAF7] px-5 py-2 text-xs font-mono font-medium text-[#1D2023] hover:border-[#1D2023] hover:bg-[#FFF5C2] transition-colors cursor-pointer"
          >
            {showAll ? "Show fewer" : `Show all ${filtered.length} certificates`}
          </button>
        </div>
      )}

      {activeCert && activeImageSrc && (
        <div
          className="fixed inset-0 z-50 pointer-events-auto flex items-center justify-center bg-[#141619]/85 backdrop-blur-xs p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={activeCert.title}
          onClick={() => setActiveCert(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E2D9] px-5 py-3.5">
              <div className="min-w-0">
                <div className="font-serif text-lg text-[#1D2023] leading-snug truncate">
                  {activeCert.title}
                </div>
                <div className="text-xs text-[#5A6068]">
                  {activeCert.issuer}
                  {activeCert.issued_at
                    ? ` · ${formatDate(activeCert.issued_at, { year: "numeric", month: "short" })}`
                    : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCert(null)}
                aria-label="Close preview"
                className="rounded-full border border-[#E5E2D9] p-1.5 text-[#5A6068] hover:text-[#1D2023] hover:border-[#1D2023] transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-[#F7F6F2] p-4 flex items-center justify-center">
              <img
                src={safeHref(activeImageSrc)}
                alt={activeCert.title}
                className="max-h-[70vh] w-auto rounded-lg border border-[#E5E2D9] bg-white object-contain shadow-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E2D9] px-5 py-3 bg-[#FAFAF7]">
              <a
                href={safeHref(activeImageSrc)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#1D2023] hover:underline"
              >
                <FileText className="h-3.5 w-3.5" /> Open Original
              </a>
              {activeCert.credential_url && (
                <a
                  href={safeHref(activeCert.credential_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1D2023] px-4 py-1.5 text-xs font-semibold text-[#FCCF00] hover:bg-[#2A2E33] transition-colors"
                >
                  Verify Credential <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
