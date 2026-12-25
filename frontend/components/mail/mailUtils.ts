import type { MailAddress, MailMessage } from "@/types";

export const MAILBOX_COLORS = [
  "#FCCF00",
  "#1D2023",
  "#2563EB",
  "#059669",
  "#D97706",
  "#DC2626",
  "#7C3AED",
  "#0D9488",
];

export function parseAddresses(raw: string): MailAddress[] {
  return raw
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const m = /^(.*?)<([^<>]+)>$/.exec(entry);
      if (m) {
        return { name: m[1].trim().replace(/^["']|["']$/g, ""), address: m[2].trim().toLowerCase() };
      }
      return { address: entry.toLowerCase() };
    })
    .filter((a) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.address));
}

export function formatAddresses(list?: MailAddress[] | null): string {
  if (!list || list.length === 0) return "";
  return list.map((a) => (a.name ? `${a.name} <${a.address}>` : a.address)).join(", ");
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMailDate(iso?: string | null, compact = false): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (compact) {
    return sameDay
      ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : d.toLocaleDateString([], { month: "short", day: "numeric" });
  }
  return d.toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildQuotedHtml(msg: MailMessage, mode: "reply" | "reply_all" | "forward"): string {
  const sender = msg.from_name ? `${msg.from_name} <${msg.from_address}>` : msg.from_address;
  const dateStr = formatMailDate(msg.sent_at || msg.received_at || msg.sort_at);
  const inner = msg.body_html
    ? msg.body_html
    : `<p>${escapeHtml(msg.body_text || "").replace(/\n/g, "<br>")}</p>`;

  if (mode === "forward") {
    const toStr = formatAddresses(msg.to_json);
    const ccStr = formatAddresses(msg.cc_json);
    return [
      `<div style="margin-top:16px;padding-top:12px;border-top:1px solid #E5E2D9;color:#5A6068;font-size:13px;">`,
      `<div>---------- Forwarded message ---------</div>`,
      `<div><strong>From:</strong> ${escapeHtml(sender)}</div>`,
      `<div><strong>Date:</strong> ${escapeHtml(dateStr)}</div>`,
      `<div><strong>Subject:</strong> ${escapeHtml(msg.subject || "")}</div>`,
      toStr ? `<div><strong>To:</strong> ${escapeHtml(toStr)}</div>` : "",
      ccStr ? `<div><strong>Cc:</strong> ${escapeHtml(ccStr)}</div>` : "",
      `<div style="margin-top:12px;color:#1D2023;">${inner}</div>`,
      `</div>`,
    ].join("");
  }

  return [
    `<div style="margin-top:16px;color:#5A6068;font-size:13px;">`,
    `<div>On ${escapeHtml(dateStr)}, ${escapeHtml(sender)} wrote:</div>`,
    `<blockquote style="margin:8px 0 0 0;padding-left:12px;border-left:2px solid #D4D0C5;color:#3D4248;">${inner}</blockquote>`,
    `</div>`,
  ].join("");
}

export function buildQuotedText(msg: MailMessage, mode: "reply" | "reply_all" | "forward"): string {
  const sender = msg.from_name ? `${msg.from_name} <${msg.from_address}>` : msg.from_address;
  const dateStr = formatMailDate(msg.sent_at || msg.received_at || msg.sort_at);
  if (mode === "forward") {
    const toStr = formatAddresses(msg.to_json);
    return `\n\n---------- Forwarded message ---------\nFrom: ${sender}\nDate: ${dateStr}\nSubject: ${msg.subject}\nTo: ${toStr}\n\n${msg.body_text || ""}`;
  }
  const quotedLines = (msg.body_text || "")
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  return `\n\nOn ${dateStr}, ${sender} wrote:\n${quotedLines}`;
}

export function buildReferencesHeader(msg: MailMessage): string {
  const parts = [msg.references_hdr, msg.rfc_message_id]
    .map((s) => (s || "").trim())
    .filter(Boolean);
  return parts.join(" ");
}

export function buildReplySubject(subject: string, mode: "reply" | "reply_all" | "forward"): string {
  const clean = (subject || "").trim();
  if (mode === "forward") {
    return /^fwd?:/i.test(clean) ? clean : `Fwd: ${clean}`;
  }
  return /^re:/i.test(clean) ? clean : `Re: ${clean}`;
}

export function buildSafeIframeSrcDoc(rawHtml: string, loadRemoteImages: boolean): string {
  const csp = loadRemoteImages
    ? "default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline';"
    : "default-src 'none'; img-src data:; style-src 'unsafe-inline';";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank"><style>body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.6;color:#1D2023;margin:0;padding:4px 0;word-break:break-word;}img{max-width:100%;height:auto;border-radius:6px;}a{color:#1D2023;text-decoration:underline;text-decoration-color:#FCCF00;text-underline-offset:2px;}blockquote{margin:10px 0;padding-left:12px;border-left:2px solid #D4D0C5;color:#5A6068;}pre,code{background:#F4F2EC;padding:2px 5px;border-radius:4px;font-size:12px;}</style></head><body>${rawHtml}</body></html>`;
}
