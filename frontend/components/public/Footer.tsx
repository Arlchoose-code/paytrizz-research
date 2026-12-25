"use client";

import React, { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { SocialLink } from "@/types";
import { apiFetch } from "@/lib/api/client";
import { safeHref } from "@/lib/utils/sanitize";
import { SocialIcon } from "@/components/shared/SocialIcon";
import { SafeEmailLink } from "@/components/public/SafeEmailLink";

const TurnstileWidget = dynamic(
  () => import("@/components/shared/TurnstileWidget").then((m) => m.TurnstileWidget),
  { ssr: false }
);

interface FooterProps {
  siteName: string;
  logoDarkUrl?: string;
  logoUrl?: string;
  tagline?: string;
  copyright?: string;
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
  activePageKeys?: string[];
  socials: SocialLink[];
  turnstileEnabled?: boolean;
}

export function Footer({
  siteName,
  logoDarkUrl,
  logoUrl,
  tagline,
  copyright,
  contactEmail = "hello@paytrizz.com",
  contactPhone,
  contactAddress,
  activePageKeys,
  socials,
  turnstileEnabled = false,
}: FooterProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showTurnstile, setShowTurnstile] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);

  const handleToken = useCallback((t: string) => setTurnstileToken(t), []);

  const allowed = activePageKeys ? new Set(activePageKeys) : null;
  const isOn = (key: string) => !allowed || allowed.has(key);
  const logo = logoDarkUrl || logoUrl;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (turnstileEnabled && !turnstileToken) {
      setShowTurnstile(true);
      const { toast } = await import("sonner");
      toast.info("Please complete the security verification below.");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch("/api/newsletter/subscribe", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          source: "footer",
          turnstile_token: turnstileEnabled ? turnstileToken : undefined,
        }),
      });
      const { toast } = await import("sonner");
      toast.success("Subscribed to research dispatches!");
      setEmail("");
      setTurnstileToken("");
      setShowTurnstile(false);
    } catch (err) {
      if (turnstileEnabled) setResetSignal((s) => s + 1);
      const { toast } = await import("sonner");
      toast.error(err instanceof Error ? err.message : "Could not subscribe");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#141619] text-[#E5E2D9] pt-16 sm:pt-20 overflow-hidden mt-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-16 border-b border-white/10">
          <div className="lg:col-span-5 space-y-5">
            <div className="flex items-center gap-2.5">
              {logo ? (
                <img src={logo} alt={siteName} className="h-7 w-auto object-contain" />
              ) : (
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/10">
                  <span className="h-3 w-3 bg-[#FCCF00]" />
                </span>
              )}
              <span className="font-serif text-xl text-white">{siteName}</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl text-white leading-tight">
              Follow our latest models, papers, and shipped systems.
            </h2>
            <form onSubmit={handleSubscribe} className="space-y-3 pt-1 max-w-md">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  required
                  value={email}
                  onFocus={() => {
                    if (turnstileEnabled && !showTurnstile) setShowTurnstile(true);
                  }}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (turnstileEnabled && !showTurnstile) setShowTurnstile(true);
                  }}
                  placeholder="you@organization.com"
                  className="flex-1 h-11 rounded-full border border-white/20 bg-white/5 px-4 text-sm text-white placeholder:text-white/60 focus:outline-none focus:border-[#FCCF00]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-sweep btn-sweep-ink-yellow h-11 rounded-full border border-[#FCCF00] bg-[#FCCF00] px-5 text-sm font-semibold text-[#1D2023] disabled:opacity-60 cursor-pointer shrink-0"
                >
                  {submitting ? "Joining..." : "Subscribe"}
                </button>
              </div>
              {turnstileEnabled && showTurnstile && (
                <TurnstileWidget
                  enabled={true}
                  theme="dark"
                  onToken={handleToken}
                  resetSignal={resetSignal}
                />
              )}
            </form>
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-8 text-sm">
            <div className="space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Research</div>
              <ul className="space-y-2 text-white/80">
                {isOn("models") && <li><Link href="/models" className="hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors">AI Models</Link></li>}
                {isOn("research") && <li><Link href="/research" className="hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors">Papers</Link></li>}
                {isOn("newsroom") && <li><Link href="/newsroom" className="hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors">Newsroom</Link></li>}
              </ul>
            </div>
            <div className="space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Applied</div>
              <ul className="space-y-2 text-white/80">
                {isOn("work") && <li><Link href="/work" className="hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors">Case Studies</Link></li>}
                {isOn("team") && <li><Link href="/team" className="hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors">Team</Link></li>}
                {isOn("about") && <li><Link href="/about" className="hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors">About Lab</Link></li>}
              </ul>
            </div>
            <div className="space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Connect</div>
              <ul className="space-y-2 text-white/80">
                {isOn("contact") && <li><Link href="/contact" className="hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors">Contact</Link></li>}
                <li>
                  <SafeEmailLink
                    email={contactEmail}
                    className="hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors break-all"
                  />
                </li>
                {contactPhone && <li className="text-white/75">{contactPhone}</li>}
                {contactAddress && <li className="text-white/75 text-xs">{contactAddress}</li>}
              </ul>
            </div>
            <div className="space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Channels</div>
              <ul className="space-y-2.5 text-white/80">
                {socials.filter((s) => s.is_active).map((s) => (
                  <li key={s.id}>
                    <a
                      href={safeHref(s.url, "#")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 hover:text-[#FCCF00] active:text-[#FCCF00] transition-colors"
                    >
                      <SocialIcon platform={s.platform} className="h-3.5 w-3.5 shrink-0 opacity-80" />
                      <span>{s.label}</span>
                    </a>
                  </li>
                ))}
                {socials.filter((s) => s.is_active).length === 0 && (
                  <li className="text-white/70 text-xs">GitHub, Hugging Face</li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 py-6 text-xs text-white/70">
          <p>{copyright || `© ${new Date().getFullYear()} ${siteName}. ${tagline || "All rights reserved."}`}</p>
          <div className="flex items-center gap-5">
            {isOn("privacy") && <Link href="/privacy" className="hover:text-white active:text-[#FCCF00] transition-colors">Privacy Policy</Link>}
            {isOn("terms") && <Link href="/terms" className="hover:text-white active:text-[#FCCF00] transition-colors">Terms of Service</Link>}
          </div>
        </div>
      </div>

      {/* Oversized Clipped Editorial Wordmark */}
      <div aria-hidden="true" className="select-none pointer-events-none pt-2 -mb-[0.16em] text-center overflow-hidden">
        <span className="font-serif font-medium text-[clamp(3.2rem,14vw,12rem)] leading-none tracking-[-0.04em] text-white/[0.07] whitespace-nowrap">
          {siteName}
        </span>
      </div>
    </footer>
  );
}
