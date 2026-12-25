"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api/client";
import type { AnalyticsSummary } from "@/types";
import { DashboardCharts, type ChartRange } from "@/components/admin/DashboardCharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [days, setDays] = useState<ChartRange>(30);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  useEffect(() => {
    apiFetch<Record<string, unknown>>("/api/admin/dashboard")
      .then((res) => setStats(res.data || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setAnalyticsLoading(true);
    apiFetch<AnalyticsSummary>(`/api/admin/analytics/summary?days=${days}`)
      .then((res) => {
        if (active) setAnalytics(res.data || null);
      })
      .catch(() => {
        if (active) setAnalytics(null);
      })
      .finally(() => {
        if (active) setAnalyticsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days]);

  const num = (key: string) => {
    if (!stats) return 0;
    const v = Number(stats[key]);
    return Number.isFinite(v) ? v : 0;
  };

  const kpis = [
    { label: "AI Models", value: stats ? String(num("models_total")) : "-", href: "/admin/models" },
    { label: "Applied Work", value: stats ? String(num("work_total")) : "-", href: "/admin/work" },
    { label: "Publications", value: stats ? String(num("research_total") + num("newsroom_total")) : "-", href: "/admin/publications" },
    { label: "Team Members", value: stats ? String(num("team_total")) : "-", href: "/admin/team" },
    { label: "Pending Approvals", value: stats ? String(num("pending_approvals")) : "-", href: "/admin/approvals?status=pending" },
    { label: "New Inquiries", value: stats ? String(num("new_inquiries")) : "-", href: "/admin/inquiries" },
    { label: "Subscribers", value: stats ? String(num("newsletter_active")) : "-", href: "/admin/newsletter" },
    { label: "Unread Company Mail", value: stats ? String(num("unread_company_mail")) : "-", href: "/webmail" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-2 block">Control Room</span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#1D2023]">Admin Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/approvals?status=pending" className="rounded-full bg-[#FCCF00] px-4 py-2 text-xs font-semibold text-[#1D2023] hover:bg-[#E5BC00]">
            Review Approvals
          </Link>
          <Link href="/webmail" className="rounded-full bg-[#1D2023] px-4 py-2 text-xs font-medium text-white hover:bg-[#2A2E33]">
            Open Webmail ↗
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href}>
            <Card className="hover:border-[#FCCF00] transition-colors h-full">
              <CardHeader className="pb-2">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#5A6068]">{k.label}</span>
              </CardHeader>
              <CardContent>
                <div className="font-serif text-3xl sm:text-4xl text-[#1D2023]">{k.value}</div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Pending Breakdown & 24h Mail Pulse */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Pending Queue Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <Link href="/admin/approvals?status=pending" className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 hover:border-[#FCCF00]">
              <div className="font-serif text-2xl text-[#1D2023]">{stats ? num("pending_models") : "-"}</div>
              <div className="font-mono text-[10px] uppercase text-[#5A6068]">Models</div>
            </Link>
            <Link href="/admin/approvals?status=pending" className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 hover:border-[#FCCF00]">
              <div className="font-serif text-2xl text-[#1D2023]">{stats ? num("pending_work") : "-"}</div>
              <div className="font-mono text-[10px] uppercase text-[#5A6068]">Work</div>
            </Link>
            <Link href="/admin/approvals?status=pending" className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 hover:border-[#FCCF00]">
              <div className="font-serif text-2xl text-[#1D2023]">{stats ? num("pending_publications") : "-"}</div>
              <div className="font-mono text-[10px] uppercase text-[#5A6068]">Publications</div>
            </Link>
            <Link href="/admin/approvals?status=pending" className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 hover:border-[#FCCF00]">
              <div className="font-serif text-2xl text-[#1D2023]">{stats ? num("pending_revisions") : "-"}</div>
              <div className="font-mono text-[10px] uppercase text-[#5A6068]">Revisions</div>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mail Pulse (Last 24 Hours)</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3">
              <div className="font-serif text-2xl text-[#1D2023]">{stats ? num("mail_sent_24h") : "-"}</div>
              <div className="font-mono text-[10px] uppercase text-[#5A6068]">Sent</div>
            </div>
            <div className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3">
              <div className="font-serif text-2xl text-[#1D2023]">{stats ? num("mail_received_24h") : "-"}</div>
              <div className="font-mono text-[10px] uppercase text-[#5A6068]">Received</div>
            </div>
            <div className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3">
              <div className={`font-serif text-2xl ${num("mail_bounced_24h") > 0 ? "text-red-600" : "text-[#1D2023]"}`}>
                {stats ? num("mail_bounced_24h") : "-"}
              </div>
              <div className="font-mono text-[10px] uppercase text-[#5A6068]">Bounced</div>
            </div>
            <div className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3">
              <div className={`font-serif text-2xl ${num("mail_complained_24h") > 0 ? "text-amber-700" : "text-[#1D2023]"}`}>
                {stats ? num("mail_complained_24h") : "-"}
              </div>
              <div className="font-mono text-[10px] uppercase text-[#5A6068]">Complained</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Content & Activity Charts */}
      <DashboardCharts
        analytics={analytics}
        days={days}
        onDaysChange={setDays}
        loading={analyticsLoading}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 text-sm">
            <Link href="/admin/team" className="rounded-lg border border-[#E5E2D9] p-3 hover:border-[#FCCF00]">+ Add Team Member</Link>
            <Link href="/admin/models" className="rounded-lg border border-[#E5E2D9] p-3 hover:border-[#FCCF00]">+ Publish AI Model</Link>
            <Link href="/admin/work" className="rounded-lg border border-[#E5E2D9] p-3 hover:border-[#FCCF00]">+ Add Case Study</Link>
            <Link href="/admin/pages" className="rounded-lg border border-[#E5E2D9] p-3 hover:border-[#FCCF00]">Edit Pages & SEO</Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Governance & Mail</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 text-sm">
            <Link href="/admin/inquiries" className="rounded-lg border border-[#E5E2D9] p-3 hover:border-[#FCCF00]">Reply to Inquiries</Link>
            <Link href="/admin/mail-monitor" className="rounded-lg border border-[#E5E2D9] p-3 hover:border-[#FCCF00]">Read-Only Mail Monitor</Link>
            <Link href="/admin/mail-logs" className="rounded-lg border border-[#E5E2D9] p-3 hover:border-[#FCCF00]">Inspect Mail Logs</Link>
            <Link href="/admin/audit-logs" className="rounded-lg border border-[#E5E2D9] p-3 hover:border-[#FCCF00]">System Audit Logs</Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
