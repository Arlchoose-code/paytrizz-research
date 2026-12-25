import DOMPurify from "isomorphic-dompurify";

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function sanitizeRichHTML(raw: string | null | undefined): string {
  if (!raw) return "";
  return DOMPurify.sanitize(raw, {
    ALLOWED_TAGS: [
      "p", "br", "h2", "h3", "h4", "strong", "em", "u", "s",
      "ul", "ol", "li", "blockquote", "pre", "code", "hr",
      "a", "table", "thead", "tbody", "tr", "th", "td", "span",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "class", "colspan", "rowspan"],
    ALLOW_DATA_ATTR: false,
  });
}

export function sanitizeEmailHTML(raw: string | null | undefined, allowRemoteImages: boolean): string {
  if (!raw) return "";
  const forbiddenTags = ["script", "iframe", "object", "embed", "form", "input", "button", "style"];
  const allowedTags = [
    "div", "p", "br", "span", "strong", "b", "em", "i", "u", "s",
    "h1", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "pre", "code", "hr",
    "a", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
    ...(allowRemoteImages ? ["img"] : []),
  ];
  return DOMPurify.sanitize(raw, {
    ALLOWED_TAGS: allowedTags,
    FORBID_TAGS: forbiddenTags,
    ALLOWED_ATTR: allowRemoteImages
      ? ["href", "target", "rel", "src", "alt", "width", "height", "style"]
      : ["href", "target", "rel", "style"],
    ALLOW_DATA_ATTR: false,
  });
}

export function buildSandboxedEmailSrcDoc(
  rawHTML: string | null | undefined,
  allowRemoteImages: boolean
): string {
  const clean = sanitizeEmailHTML(rawHTML, allowRemoteImages);
  const imgPolicy = allowRemoteImages ? "img-src http: https: data:;" : "img-src 'none';";
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${imgPolicy} style-src 'unsafe-inline'; base-uri 'none'; form-action 'none';" />
<style>
  body {
    margin: 0;
    padding: 16px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.6;
    color: #1D2023;
    background: #FFFFFF;
    word-break: break-word;
  }
  a { color: #1D2023; text-decoration: underline; text-decoration-color: #FCCF00; text-decoration-thickness: 2px; }
  blockquote { border-left: 3px solid #E5E2D9; margin: 12px 0; padding-left: 12px; color: #5A6068; }
  pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; background: #F7F6F2; border-radius: 4px; }
  pre { padding: 10px; overflow-x: auto; }
  table { border-collapse: collapse; max-width: 100%; }
  th, td { border: 1px solid #E5E2D9; padding: 6px 8px; }
  img { max-width: 100%; height: auto; }
</style>
</head>
<body>${clean}</body>
</html>`;
}

export function isSafeUrl(raw: string | null | undefined, allowRelative = true): boolean {
  const val = (raw || "").trim();
  if (!val) return true;
  if (/[\r\n\0]/.test(val)) return false;
  if (allowRelative && val.startsWith("/") && !val.startsWith("//")) return true;
  try {
    const parsed = new URL(val);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export function safeHref(raw: string | null | undefined, fallback = "#"): string {
  return isSafeUrl(raw, true) && raw?.trim() ? raw.trim() : fallback;
}
