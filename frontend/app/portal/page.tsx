"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function PortalDashboardPage() {
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    apiFetch<Record<string, unknown>>("/api/portal/dashboard")
      .then((res) => setStats(res.data || null))
      .catch(() => {});
  }, []);

  const num = (key: string) => {
    if (!stats) return 0;
    const v = Number(stats[key]);
    return Number.isFinite(v) ? v : 0;
  };

  const memberSlug = typeof stats?.member_slug === "string" ? stats.member_slug : "";

  const cards = [
    { label: "Assigned Models", value: stats ? String(num("models_count")) : "-", href: "/portal/content" },
    { label: "Assigned Projects", value: stats ? String(num("work_count")) : "-", href: "/portal/content" },
    { label: "Research Papers", value: stats ? String(num("research_count")) : "-", href: "/portal/content" },
    { label: "Newsroom Posts", value: stats ? String(num("newsroom_count")) : "-", href: "/portal/content" },
    { label: "Pending Revisions", value: stats ? String(num("pending_revisions")) : "-", href: "/portal/revisions" },
    { label: "Unread Mail", value: stats ? String(num("unread_mail")) : "-", href: "/webmail" },
    { label: "My Mailboxes", value: stats ? String(num("mailbox_count")) : "-", href: "/portal/account" },
    { label: "Profile Strength", value: stats ? `${num("profile_strength")}%` : "-", href: "/portal/profile" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-2 block">Researcher Workspace</span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#1D2023]">Member Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {memberSlug && (
            <Link
              href={`/team/${memberSlug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D0C5] bg-white px-4 py-2.5 text-xs font-medium text-[#1D2023] hover:border-[#1D2023]"
            >
              View Public Profile <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <Link href="/webmail" className="rounded-full bg-[#FCCF00] px-5 py-2.5 text-xs font-semibold text-[#1D2023] hover:bg-[#E5BC00]">
            Open Webmail ↗
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href}>
            <Card className="hover:border-[#FCCF00] transition-colors h-full">
              <CardHeader className="pb-2">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#5A6068]">{c.label}</span>
              </CardHeader>
              <CardContent>
                <div className="font-serif text-3xl sm:text-4xl text-[#1D2023]">{c.value}</div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl text-[#1D2023]">Need a @paytrizz.com mailbox?</h2>
          <p className="text-sm text-[#5A6068]">Create and manage your personal lab email addresses under Account & Mailboxes.</p>
        </div>
        <Link href="/portal/account" className="rounded-full bg-[#1D2023] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#2A2E33]">
          Manage Mailboxes
        </Link>
      </div>
    </div>
  );
}
