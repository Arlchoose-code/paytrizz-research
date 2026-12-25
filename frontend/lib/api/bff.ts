import { NextRequest, NextResponse } from "next/server";

export const BACKEND_ORIGIN = (
  process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8080"
).replace(/\/$/, "");

const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "content-encoding",
  "content-length",
]);

function extractSetCookies(headers: Headers): string[] {
  const anyHeaders = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof anyHeaders.getSetCookie === "function") {
    return anyHeaders.getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

function forwardSetCookies(source: Response, target: NextResponse) {
  for (const cookie of extractSetCookies(source.headers)) {
    target.headers.append("set-cookie", cookie);
  }
}

function buildCookieHeaderWithRefreshed(originalCookie: string, setCookies: string[]): string {
  const map = new Map<string, string>();
  for (const part of originalCookie.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
    }
  }
  for (const sc of setCookies) {
    const pair = sc.split(";")[0];
    const idx = pair.indexOf("=");
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (v) map.set(k, v);
      else map.delete(k);
    }
  }
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
}

function extractCookieValue(cookieHeader: string, name: string): string {
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0 && part.slice(0, idx).trim() === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return "";
}

function buildUpstreamHeaders(
  req: NextRequest,
  cookieOverride?: string,
  csrfOverride?: string
): Headers {
  const headers = new Headers();
  const cookie = cookieOverride ?? req.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);

  // SECURITY: Strictly forward caller's X-CSRF-Token header as-is.
  // Only replace it with the freshly rotated token on a post-refresh retry when the caller
  // ALREADY presented a matching double-submit X-CSRF-Token header on the original request.
  const csrfHeader = csrfOverride ?? req.headers.get("x-csrf-token");
  if (csrfHeader) headers.set("x-csrf-token", csrfHeader);

  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  const accept = req.headers.get("accept");
  if (accept) headers.set("accept", accept);

  const ua = req.headers.get("user-agent");
  if (ua) headers.set("user-agent", ua);

  const xff = req.headers.get("x-forwarded-for");
  if (xff) headers.set("x-forwarded-for", xff);

  const xRealIp = req.headers.get("x-real-ip");
  if (xRealIp) headers.set("x-real-ip", xRealIp);

  return headers;
}

export interface ProxyOptions {
  /** Override upstream HTTP method */
  method?: string;
  /** Disable auto-refresh on 401 (e.g., for login/refresh/logout itself) */
  skipRefresh?: boolean;
  /** Keep streaming body untouched (for SSE streams) */
  streaming?: boolean;
}

const SKIP_REFRESH_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/refresh",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/sso/exchange",
]);

export async function proxyToBackend(
  req: NextRequest,
  backendPath: string,
  opts: ProxyOptions = {}
): Promise<NextResponse> {
  const method = opts.method || req.method;
  const search = req.nextUrl.search || "";
  const url = `${BACKEND_ORIGIN}${backendPath}${search}`;

  let bodyBuf: ArrayBuffer | undefined;
  if (method !== "GET" && method !== "HEAD") {
    bodyBuf = await req.arrayBuffer();
  }

  const doFetch = (cookieOverride?: string, csrfOverride?: string) =>
    fetch(url, {
      method,
      headers: buildUpstreamHeaders(req, cookieOverride, csrfOverride),
      body: bodyBuf && bodyBuf.byteLength > 0 ? bodyBuf : undefined,
      cache: "no-store",
      redirect: "manual",
    });

  let upstream = await doFetch();
  let refreshedSetCookies: string[] = [];

  if (
    upstream.status === 401 &&
    !opts.skipRefresh &&
    !SKIP_REFRESH_PATHS.has(backendPath)
  ) {
    const refreshRes = await fetch(`${BACKEND_ORIGIN}/api/auth/refresh`, {
      method: "POST",
      headers: buildUpstreamHeaders(req),
      cache: "no-store",
    });
    if (refreshRes.ok) {
      refreshedSetCookies = extractSetCookies(refreshRes.headers);
      const originalCookie = req.headers.get("cookie") || "";
      const updatedCookie = buildCookieHeaderWithRefreshed(
        originalCookie,
        refreshedSetCookies
      );
      const origCsrfHeader = req.headers.get("x-csrf-token") || "";
      const origCsrfCookie = extractCookieValue(originalCookie, "csrf_token");
      const newCsrfCookie = extractCookieValue(updatedCookie, "csrf_token");
      const csrfOverride =
        origCsrfHeader && origCsrfCookie && origCsrfHeader === origCsrfCookie && newCsrfCookie
          ? newCsrfCookie
          : undefined;
      upstream = await doFetch(updatedCookie, csrfOverride);
    }
  }

  const outHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!HOP_BY_HOP_HEADERS.has(lower) && lower !== "set-cookie") {
      outHeaders.set(key, value);
    }
  });

  if (opts.streaming || upstream.headers.get("content-type")?.includes("text/event-stream")) {
    outHeaders.set("Cache-Control", "no-cache, no-transform");
    outHeaders.set("X-Accel-Buffering", "no");
    const streamRes = new NextResponse(upstream.body, {
      status: upstream.status,
      headers: outHeaders,
    });
    for (const sc of refreshedSetCookies) streamRes.headers.append("set-cookie", sc);
    forwardSetCookies(upstream, streamRes);
    return streamRes;
  }

  const resBuf = await upstream.arrayBuffer();
  const res = new NextResponse(resBuf, {
    status: upstream.status,
    headers: outHeaders,
  });
  for (const sc of refreshedSetCookies) res.headers.append("set-cookie", sc);
  forwardSetCookies(upstream, res);
  return res;
}

export async function serverFetchBackend<T>(
  backendPath: string,
  revalidateSeconds = 60
): Promise<T | null> {
  try {
    const init: RequestInit =
      revalidateSeconds <= 0
        ? { cache: "no-store" }
        : { next: { revalidate: revalidateSeconds } };
    const res = await fetch(`${BACKEND_ORIGIN}${backendPath}`, init);
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: T };
    return json?.data ?? null;
  } catch {
    return null;
  }
}
