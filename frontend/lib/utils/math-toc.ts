import katex from "katex";
import { sanitizeRichHTML } from "./sanitize";

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 64) || "section";
}

function unescapeBasicEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function renderLatexSafely(raw: string, displayMode: boolean): string {
  try {
    return katex.renderToString(unescapeBasicEntities(raw.trim()), {
      displayMode,
      throwOnError: false,
      trust: false,
      strict: "ignore",
    });
  } catch {
    return raw;
  }
}

/**
 * Sanitizes rich HTML first, renders $$...$$ and $...$ math via KaTeX (skipping <pre>/<code>),
 * and extracts h2/h3 headings with deterministic IDs for the sticky Table of Contents.
 */
export function prepareArticleContent(rawHTML: string | null | undefined): {
  html: string;
  headings: TocHeading[];
} {
  const safe = sanitizeRichHTML(rawHTML);
  if (!safe) return { html: "", headings: [] };

  // Protect <pre>...</pre> and <code>...</code> blocks from math replacement
  const protectedBlocks: string[] = [];
  let work = safe.replace(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, (match) => {
    const idx = protectedBlocks.push(match) - 1;
    return `@@PROTECTED_${idx}@@`;
  });

  // Block math $$...$$
  work = work.replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr: string) => {
    if (!expr.trim()) return _m;
    return renderLatexSafely(expr, true);
  });

  // Inline math $...$ (avoid matching currency like "$100" by rejecting trailing digits-only or leading/trailing spaces)
  work = work.replace(/(^|[^\\$])\$([^\s$<][^$\n]{0,160}?[^\s$]|[^\s$<0-9])\$(?!\d)/g, (m, pre: string, expr: string) => {
    if (/^\d+(?:[.,]\d+)?$/.test(expr.trim())) return m;
    return `${pre}${renderLatexSafely(expr, false)}`;
  });

  // Restore protected code blocks
  work = work.replace(/@@PROTECTED_(\d+)@@/g, (_m, idxStr: string) => {
    return protectedBlocks[Number(idxStr)] ?? "";
  });

  // Extract headings and inject deterministic unique IDs
  const headings: TocHeading[] = [];
  const usedIds = new Map<string, number>();

  work = work.replace(/<h([23])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi, (_m, lvlStr: string, attrs = "", inner: string) => {
    const level = Number(lvlStr) as 2 | 3;
    const plain = inner.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (!plain) return _m;
    const base = slugifyHeading(plain);
    const seen = usedIds.get(base) || 0;
    usedIds.set(base, seen + 1);
    const id = seen === 0 ? base : `${base}-${seen + 1}`;
    headings.push({ id, text: plain, level });
    if (/id\s*=/i.test(attrs)) {
      return `<h${level}${attrs}>${inner}</h${level}>`;
    }
    return `<h${level} id="${id}"${attrs}>${inner}</h${level}>`;
  });

  return { html: work, headings };
}
