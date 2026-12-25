export function formatDate(raw: string | null | undefined, opts?: Intl.DateTimeFormatOptions): string {
  if (!raw) return "-";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-US", opts || { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(raw: string | null | undefined): string {
  if (!raw) return "-";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortMailDate(raw: string | null | undefined): string {
  if (!raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  }
  if (d.getFullYear() === now.getFullYear()) {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** idx).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function initialsOf(name: string | null | undefined): string {
  if (!name) return "PR";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function parseJsonSetting<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function toDateInputValue(raw: string | null | undefined): string {
  if (!raw) return "";
  return String(raw).slice(0, 10);
}

export function computeMonthsBetween(startRaw?: string | null, endRaw?: string | null, isCurrent?: boolean): number {
  if (!startRaw) return 0;
  const start = new Date(startRaw);
  if (Number.isNaN(start.getTime())) return 0;
  const end = isCurrent || !endRaw ? new Date() : new Date(endRaw);
  if (Number.isNaN(end.getTime()) || end < start) return 0;
  const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1;
  return Math.max(1, months);
}

export function formatMonthsDuration(months: number): string {
  if (months <= 0) return "";
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  const parts: string[] = [];
  if (yrs > 0) parts.push(`${yrs} ${yrs === 1 ? "yr" : "yrs"}`);
  if (rem > 0) parts.push(`${rem} ${rem === 1 ? "mo" : "mos"}`);
  return parts.join(" ");
}

export function formatExperienceDuration(startRaw?: string | null, endRaw?: string | null, isCurrent?: boolean): string {
  return formatMonthsDuration(computeMonthsBetween(startRaw, endRaw, isCurrent));
}

export function computeTotalExperienceLabel(
  experiences?: Array<{ start_date?: string | null; end_date?: string | null; is_current?: boolean }>
): string {
  if (!experiences || experiences.length === 0) return "";
  const total = experiences.reduce(
    (sum, exp) => sum + computeMonthsBetween(exp.start_date, exp.end_date, exp.is_current),
    0
  );
  if (total <= 0) return "";
  const yrs = Math.floor(total / 12);
  if (yrs >= 1) return `${yrs}+ ${yrs === 1 ? "yr" : "yrs"} experience`;
  return `${total} ${total === 1 ? "mo" : "mos"} experience`;
}
