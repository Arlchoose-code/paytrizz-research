"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, TrendingUp } from "lucide-react";
import type { AnalyticsSummary } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

export type ChartRange = 7 | 14 | 30 | 90;

interface DashboardChartsProps {
  analytics: AnalyticsSummary | null;
  days: ChartRange;
  onDaysChange: (d: ChartRange) => void;
  loading: boolean;
}

const SECTION_META: Record<string, { label: string; color: string }> = {
  model: { label: "AI Models", color: "#1D2023" },
  research: { label: "Research", color: "#FCCF00" },
  work: { label: "Applied Work", color: "#3B82F6" },
  newsroom: { label: "Newsroom", color: "#10B981" },
  team: { label: "Team Profiles", color: "#8B5CF6" },
};

const RANGE_OPTIONS: ChartRange[] = [7, 14, 30, 90];

function formatShortDate(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function niceMax(value: number): number {
  if (value <= 4) return 4;
  if (value <= 10) return Math.ceil(value / 2) * 2;
  if (value <= 50) return Math.ceil(value / 10) * 10;
  if (value <= 200) return Math.ceil(value / 25) * 25;
  const mag = Math.pow(10, Math.floor(Math.log10(value)));
  return Math.ceil(value / mag) * mag;
}

function pickTickIndices(len: number, maxTicks = 6): number[] {
  if (len <= 0) return [];
  if (len <= maxTicks) return Array.from({ length: len }, (_, i) => i);
  const step = (len - 1) / (maxTicks - 1);
  const seen = new Set<number>();
  for (let i = 0; i < maxTicks; i++) {
    seen.add(Math.round(i * step));
  }
  return Array.from(seen).sort((a, b) => a - b);
}

export function DashboardCharts({
  analytics,
  days,
  onDaysChange,
  loading,
}: DashboardChartsProps) {
  const [chartMode, setChartMode] = useState<"area" | "bar">("area");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoveredType, setHoveredType] = useState<string | null>(null);
  const [actHoverIdx, setActHoverIdx] = useState<number | null>(null);

  const daily = useMemo(() => analytics?.daily || [], [analytics]);
  const activity = useMemo(() => analytics?.activity_daily || [], [analytics]);
  const topContent = useMemo(() => analytics?.top_content || [], [analytics]);

  const totalRange = analytics?.total_range ?? analytics?.total_30d ?? 0;
  const prevTotal = analytics?.prev_range_total ?? 0;
  const dailyAvg = days > 0 ? totalRange / days : 0;
  const peakDay = useMemo(() => {
    if (analytics?.peak_day) return analytics.peak_day;
    let best = { date: "", views: 0 };
    for (const d of daily) {
      if (d.views >= best.views) best = d;
    }
    return best;
  }, [analytics, daily]);

  const growthLabel = useMemo(() => {
    if (prevTotal <= 0) {
      return totalRange > 0
        ? { text: "New", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" }
        : { text: "0%", tone: "bg-[#EFECE3] text-[#5A6068] border-[#E5E2D9]" };
    }
    const pct = Math.round(((totalRange - prevTotal) / prevTotal) * 100);
    if (pct > 0) return { text: `+${pct}%`, tone: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    if (pct < 0) return { text: `${pct}%`, tone: "bg-red-50 text-red-700 border-red-200" };
    return { text: "0%", tone: "bg-[#EFECE3] text-[#5A6068] border-[#E5E2D9]" };
  }, [prevTotal, totalRange]);

  // Traffic SVG geometry
  const W = 720;
  const H = 240;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxViews = niceMax(Math.max(0, ...daily.map((d) => d.views)));
  const ySteps = [0, 0.25, 0.5, 0.75, 1];
  const tickIndices = pickTickIndices(daily.length, 6);

  const getX = (idx: number) =>
    daily.length <= 1 ? padL + plotW / 2 : padL + (idx / (daily.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - (val / maxViews) * plotH;

  const linePath = daily
    .map((d, i) => `${i === 0 ? "M" : "L"}${getX(i).toFixed(1)},${getY(d.views).toFixed(1)}`)
    .join(" ");
  const areaPath =
    daily.length > 0
      ? `${linePath} L${getX(daily.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${getX(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : "";

  const barSlotW = daily.length > 0 ? plotW / daily.length : plotW;
  const barW = Math.max(2, Math.min(26, barSlotW * 0.68));
  const getBarCenterX = (idx: number) => padL + (idx + 0.5) * barSlotW;

  // Donut breakdown
  const byType = useMemo(() => {
    const raw = analytics?.by_type || [];
    return raw.filter((r) => r.views > 0);
  }, [analytics]);
  const typeTotal = useMemo(() => byType.reduce((acc, r) => acc + r.views, 0), [byType]);
  const donutRadius = 56;
  const donutCirc = 2 * Math.PI * donutRadius;

  const donutSegments = useMemo(() => {
    return byType.map((item, idx) => {
      const priorViews = byType.slice(0, idx).reduce((sum, prev) => sum + prev.views, 0);
      const frac = typeTotal > 0 ? item.views / typeTotal : 0;
      const offset = typeTotal > 0 ? (priorViews / typeTotal) * donutCirc : 0;
      const len = frac * donutCirc;
      return {
        ...item,
        meta: SECTION_META[item.entity_type] || { label: item.entity_type, color: "#64748B" },
        pct: Math.round(frac * 100),
        dasharray: `${len} ${Math.max(0, donutCirc - len)}`,
        dashoffset: -offset,
      };
    });
  }, [byType, typeTotal, donutCirc]);

  const activeDonut = donutSegments.find((s) => s.entity_type === hoveredType) || null;
  const maxTopViews = Math.max(1, ...topContent.map((t) => t.views));

  // Activity grouped bar geometry
  const aW = 720;
  const aH = 190;
  const aPadL = 38;
  const aPadR = 16;
  const aPadT = 16;
  const aPadB = 34;
  const aPlotW = aW - aPadL - aPadR;
  const aPlotH = aH - aPadT - aPadB;

  const actTotals = useMemo(() => {
    return activity.reduce(
      (acc, r) => ({
        sent: acc.sent + r.mail_sent,
        received: acc.received + r.mail_received,
        inquiries: acc.inquiries + r.inquiries,
      }),
      { sent: 0, received: 0, inquiries: 0 }
    );
  }, [activity]);

  const actMax = niceMax(
    Math.max(0, ...activity.map((r) => Math.max(r.mail_sent, r.mail_received, r.inquiries)))
  );
  const actSlotW = activity.length > 0 ? aPlotW / activity.length : aPlotW;
  const subBarW = Math.max(1.5, Math.min(8, (actSlotW * 0.72) / 3));
  const actTickIndices = pickTickIndices(activity.length, 6);

  const activePoint = hoverIdx !== null && daily[hoverIdx] ? daily[hoverIdx] : null;
  const activePointX =
    hoverIdx !== null ? (chartMode === "bar" ? getBarCenterX(hoverIdx) : getX(hoverIdx)) : 0;
  const activePointY = activePoint ? getY(activePoint.views) : 0;
  const tooltipFlipLeft = activePointX > W - 165;

  const activeAct = actHoverIdx !== null && activity[actHoverIdx] ? activity[actHoverIdx] : null;
  const activeActX = actHoverIdx !== null ? aPadL + (actHoverIdx + 0.5) * actSlotW : 0;
  const actTooltipFlipLeft = activeActX > aW - 180;

  return (
    <div className="space-y-6">
      {/* Card 1: Content Traffic & Insights */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EFECE3] pb-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#1D2023]" />
              Content Traffic & Insights
            </CardTitle>
            <p className="text-xs text-[#5A6068]">
              Privacy-friendly page views across models, research, work, newsroom, and profiles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-[#D4D0C5] bg-[#FAFAF7] p-0.5">
              {RANGE_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onDaysChange(r)}
                  className={cn(
                    "rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer",
                    days === r
                      ? "bg-[#1D2023] text-[#FCCF00]"
                      : "text-[#5A6068] hover:text-[#1D2023]"
                  )}
                >
                  {r}D
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-full border border-[#D4D0C5] bg-[#FAFAF7] p-0.5">
              <button
                type="button"
                onClick={() => setChartMode("area")}
                className={cn(
                  "rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer",
                  chartMode === "area"
                    ? "bg-[#FCCF00] text-[#1D2023]"
                    : "text-[#5A6068] hover:text-[#1D2023]"
                )}
              >
                Area
              </button>
              <button
                type="button"
                onClick={() => setChartMode("bar")}
                className={cn(
                  "rounded-full px-3 py-1 font-mono text-[11px] font-medium transition-colors cursor-pointer",
                  chartMode === "bar"
                    ? "bg-[#FCCF00] text-[#1D2023]"
                    : "text-[#5A6068] hover:text-[#1D2023]"
                )}
              >
                Bar
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-5">
          {/* 4-cell KPI summary strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3.5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">
                Period Views ({days}D)
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-serif text-2xl sm:text-3xl text-[#1D2023]">{totalRange}</span>
                <span className={cn("rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold", growthLabel.tone)}>
                  {growthLabel.text}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3.5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">
                Daily Average
              </div>
              <div className="font-serif text-2xl sm:text-3xl text-[#1D2023]">
                {dailyAvg.toFixed(1)}
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3.5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">
                Peak Day
              </div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-serif text-2xl sm:text-3xl text-[#1D2023]">{peakDay.views}</span>
                {peakDay.date && (
                  <span className="font-mono text-[11px] text-[#5A6068]">
                    {formatShortDate(peakDay.date)}
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3.5 space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">
                Last 7 Days
              </div>
              <div className="font-serif text-2xl sm:text-3xl text-[#1D2023]">
                {analytics?.total_7d ?? 0}
              </div>
            </div>
          </div>

          {/* Interactive SVG Area / Bar Chart */}
          <div className={cn("rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3 sm:p-4 transition-opacity", loading && "opacity-60")}>
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">
                Daily Page Views Trend
              </span>
              <span className="font-mono text-[10px] text-[#8E939A]">
                Hover chart for details
              </span>
            </div>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label={`Daily page views chart over the last ${days} days`}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="paytrizzAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FCCF00" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#FCCF00" stopOpacity="0.03" />
                </linearGradient>
              </defs>

              {/* Y gridlines & labels */}
              {ySteps.map((step) => {
                const val = Math.round(maxViews * step);
                const y = getY(val);
                return (
                  <g key={step}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={W - padR}
                      y2={y}
                      stroke={step === 0 ? "#D4D0C5" : "#E5E2D9"}
                      strokeWidth={1}
                      strokeDasharray={step === 0 ? undefined : "4 4"}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-[#6B7280] font-mono text-[10px]"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* X-axis ticks */}
              {tickIndices.map((idx) => {
                const x = chartMode === "bar" ? getBarCenterX(idx) : getX(idx);
                const anchor = idx === 0 ? "start" : idx === daily.length - 1 ? "end" : "middle";
                return (
                  <text
                    key={daily[idx].date}
                    x={x}
                    y={H - 10}
                    textAnchor={anchor}
                    className="fill-[#6B7280] font-mono text-[10px]"
                  >
                    {formatShortDate(daily[idx].date)}
                  </text>
                );
              })}

              {/* Area / Line mode */}
              {chartMode === "area" && daily.length > 0 && (
                <>
                  <path d={areaPath} fill="url(#paytrizzAreaGrad)" />
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#1D2023"
                    strokeWidth={2.25}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {daily.map((d, i) =>
                    d.views > 0 ? (
                      <circle
                        key={d.date}
                        cx={getX(i)}
                        cy={getY(d.views)}
                        r={hoverIdx === i ? 5 : 3}
                        fill={hoverIdx === i ? "#1D2023" : "#FCCF00"}
                        stroke={hoverIdx === i ? "#FCCF00" : "#1D2023"}
                        strokeWidth={1.75}
                      />
                    ) : null
                  )}
                </>
              )}

              {/* Bar mode */}
              {chartMode === "bar" &&
                daily.map((d, i) => {
                  const barH = d.views > 0 ? Math.max(3, (d.views / maxViews) * plotH) : 2;
                  const x = getBarCenterX(i) - barW / 2;
                  const y = padT + plotH - barH;
                  return (
                    <rect
                      key={d.date}
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={3}
                      fill={
                        d.views === 0
                          ? "#E5E2D9"
                          : hoverIdx === i
                          ? "#1D2023"
                          : "#FCCF00"
                      }
                    />
                  );
                })}

              {/* Guide line on hover */}
              {activePoint && (
                <line
                  x1={activePointX}
                  y1={padT}
                  x2={activePointX}
                  y2={padT + plotH}
                  stroke="#1D2023"
                  strokeOpacity={0.35}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
              )}

              {/* Hover hit columns */}
              {daily.map((d, i) => {
                const hitW = daily.length > 1 ? plotW / daily.length : plotW;
                const hitX =
                  chartMode === "bar"
                    ? padL + i * barSlotW
                    : Math.max(padL, getX(i) - hitW / 2);
                return (
                  <rect
                    key={`hit-${d.date}`}
                    x={hitX}
                    y={padT}
                    width={hitW}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHoverIdx(i)}
                    onFocus={() => setHoverIdx(i)}
                    className="cursor-crosshair outline-none"
                  />
                );
              })}

              {/* Floating dark tooltip */}
              {activePoint && (
                <g
                  transform={`translate(${tooltipFlipLeft ? activePointX - 142 : activePointX + 12}, ${Math.max(
                    padT,
                    Math.min(padT + plotH - 54, activePointY - 26)
                  )})`}
                  pointerEvents="none"
                >
                  <rect width={130} height={48} rx={10} fill="#1D2023" />
                  <text x={12} y={19} className="fill-[#D4D0C5] font-mono text-[10px]">
                    {formatShortDate(activePoint.date)}
                  </text>
                  <text x={12} y={37} className="fill-[#FCCF00] font-mono text-[13px] font-semibold">
                    {activePoint.views} {activePoint.views === 1 ? "view" : "views"}
                  </text>
                </g>
              )}
            </svg>
          </div>

          {/* 2-Column Breakdown Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Donut: Views by Section */}
            <div className="lg:col-span-5 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 space-y-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">
                Views by Section
              </div>
              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
                <div className="relative shrink-0 h-36 w-36 flex items-center justify-center">
                  <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90" role="img" aria-label="Views by section donut chart">
                    <circle
                      cx={70}
                      cy={70}
                      r={donutRadius}
                      fill="none"
                      stroke="#E5E2D9"
                      strokeWidth={18}
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.entity_type}
                        cx={70}
                        cy={70}
                        r={donutRadius}
                        fill="none"
                        stroke={seg.meta.color}
                        strokeWidth={hoveredType === seg.entity_type ? 22 : 18}
                        strokeDasharray={seg.dasharray}
                        strokeDashoffset={seg.dashoffset}
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setHoveredType(seg.entity_type)}
                        onMouseLeave={() => setHoveredType(null)}
                      />
                    ))}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                    <span className="font-serif text-2xl leading-none text-[#1D2023]">
                      {activeDonut ? activeDonut.views : typeTotal}
                    </span>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-[#5A6068] mt-1 truncate max-w-[82px]">
                      {activeDonut ? activeDonut.meta.label : "Total Views"}
                    </span>
                  </div>
                </div>

                <div className="w-full space-y-2">
                  {donutSegments.length === 0 ? (
                    <p className="text-xs text-[#8E939A]">No views recorded in this range yet.</p>
                  ) : (
                    donutSegments.map((seg) => (
                      <div
                        key={seg.entity_type}
                        onMouseEnter={() => setHoveredType(seg.entity_type)}
                        onMouseLeave={() => setHoveredType(null)}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-default",
                          hoveredType === seg.entity_type ? "bg-white shadow-xs" : "hover:bg-white/70"
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: seg.meta.color }}
                          />
                          <span className="truncate text-[#1D2023] font-medium">
                            {seg.meta.label}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-[#5A6068] shrink-0">
                          {seg.views} ({seg.pct}%)
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Ranked Bars: Top Viewed Content */}
            <div className="lg:col-span-7 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">
                  Top Viewed Content
                </span>
                <span className="font-mono text-[10px] text-[#8E939A]">
                  {topContent.length} tracked
                </span>
              </div>
              {topContent.length === 0 ? (
                <p className="text-xs text-[#8E939A] py-8 text-center">
                  Views will appear here as visitors read models, work, research, and profiles.
                </p>
              ) : (
                <div className="space-y-3">
                  {topContent.slice(0, 6).map((item, idx) => {
                    const meta = SECTION_META[item.entity_type] || { label: item.entity_type, color: "#64748B" };
                    const pct = Math.max(4, Math.round((item.views / maxTopViews) * 100));
                    return (
                      <div key={`${item.entity_type}-${item.entity_slug}`} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[10px] text-[#8E939A] w-4 shrink-0">
                              {idx + 1}.
                            </span>
                            <span
                              className="rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider shrink-0 border border-[#E5E2D9] bg-white text-[#5A6068]"
                            >
                              {meta.label}
                            </span>
                            <Link
                              href={item.href}
                              className="truncate text-[#1D2023] font-medium hover:underline decoration-[#FCCF00] underline-offset-2"
                            >
                              {item.title}
                            </Link>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-[#1D2023] shrink-0">
                            {item.views}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#E5E2D9]/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#FCCF00] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 2: Mail & Inquiry Activity */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EFECE3] pb-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#1D2023]" />
              Mail & Inquiry Activity ({days}D)
            </CardTitle>
            <p className="text-xs text-[#5A6068]">
              Daily outbound email, inbound email, and contact inquiry volume.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#1D2023]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1D2023]" />
              Sent: <strong className="font-mono">{actTotals.sent}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#1D2023]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FCCF00]" />
              Received: <strong className="font-mono">{actTotals.received}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#1D2023]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
              Inquiries: <strong className="font-mono">{actTotals.inquiries}</strong>
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-5">
          <div className={cn("rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3 sm:p-4 transition-opacity", loading && "opacity-60")}>
            <svg
              viewBox={`0 0 ${aW} ${aH}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label={`Mail and inquiry activity chart over the last ${days} days`}
              onMouseLeave={() => setActHoverIdx(null)}
            >
              {ySteps.map((step) => {
                const val = Math.round(actMax * step);
                const y = aPadT + aPlotH - (val / actMax) * aPlotH;
                return (
                  <g key={step}>
                    <line
                      x1={aPadL}
                      y1={y}
                      x2={aW - aPadR}
                      y2={y}
                      stroke={step === 0 ? "#D4D0C5" : "#E5E2D9"}
                      strokeWidth={1}
                      strokeDasharray={step === 0 ? undefined : "4 4"}
                    />
                    <text
                      x={aPadL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-[#6B7280] font-mono text-[10px]"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {actTickIndices.map((idx) => {
                const x = aPadL + (idx + 0.5) * actSlotW;
                const anchor = idx === 0 ? "start" : idx === activity.length - 1 ? "end" : "middle";
                return (
                  <text
                    key={activity[idx].date}
                    x={x}
                    y={aH - 10}
                    textAnchor={anchor}
                    className="fill-[#6B7280] font-mono text-[10px]"
                  >
                    {formatShortDate(activity[idx].date)}
                  </text>
                );
              })}

              {activity.map((r, i) => {
                const cx = aPadL + (i + 0.5) * actSlotW;
                const gap = 1;
                const groupW = subBarW * 3 + gap * 2;
                const startX = cx - groupW / 2;

                const hSent = r.mail_sent > 0 ? Math.max(3, (r.mail_sent / actMax) * aPlotH) : 1.5;
                const hRecv = r.mail_received > 0 ? Math.max(3, (r.mail_received / actMax) * aPlotH) : 1.5;
                const hInq = r.inquiries > 0 ? Math.max(3, (r.inquiries / actMax) * aPlotH) : 1.5;

                return (
                  <g key={r.date}>
                    {actHoverIdx === i && (
                      <rect
                        x={aPadL + i * actSlotW}
                        y={aPadT}
                        width={actSlotW}
                        height={aPlotH}
                        fill="#1D2023"
                        fillOpacity={0.05}
                      />
                    )}
                    <rect
                      x={startX}
                      y={aPadT + aPlotH - hSent}
                      width={subBarW}
                      height={hSent}
                      rx={1.5}
                      fill={r.mail_sent > 0 ? "#1D2023" : "#E5E2D9"}
                    />
                    <rect
                      x={startX + subBarW + gap}
                      y={aPadT + aPlotH - hRecv}
                      width={subBarW}
                      height={hRecv}
                      rx={1.5}
                      fill={r.mail_received > 0 ? "#FCCF00" : "#E5E2D9"}
                    />
                    <rect
                      x={startX + (subBarW + gap) * 2}
                      y={aPadT + aPlotH - hInq}
                      width={subBarW}
                      height={hInq}
                      rx={1.5}
                      fill={r.inquiries > 0 ? "#10B981" : "#E5E2D9"}
                    />
                    <rect
                      x={aPadL + i * actSlotW}
                      y={aPadT}
                      width={actSlotW}
                      height={aPlotH}
                      fill="transparent"
                      onMouseEnter={() => setActHoverIdx(i)}
                      className="cursor-crosshair"
                    />
                  </g>
                );
              })}

              {activeAct && (
                <g
                  transform={`translate(${actTooltipFlipLeft ? activeActX - 158 : activeActX + 12}, ${aPadT + 6})`}
                  pointerEvents="none"
                >
                  <rect width={146} height={74} rx={10} fill="#1D2023" />
                  <text x={12} y={19} className="fill-[#D4D0C5] font-mono text-[10px]">
                    {formatShortDate(activeAct.date)}
                  </text>
                  <text x={12} y={36} className="fill-white font-mono text-[11px]">
                    Sent: {activeAct.mail_sent}
                  </text>
                  <text x={12} y={51} className="fill-[#FCCF00] font-mono text-[11px]">
                    Received: {activeAct.mail_received}
                  </text>
                  <text x={12} y={66} className="fill-[#6EE7B7] font-mono text-[11px]">
                    Inquiries: {activeAct.inquiries}
                  </text>
                </g>
              )}
            </svg>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
