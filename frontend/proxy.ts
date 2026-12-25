import { NextRequest, NextResponse } from "next/server";

// Next.js 16 proxy.ts: host-based routing ONLY (NOT an authorization boundary).
// Real auth & must_change_password guards are enforced by the Go backend and app layouts.
export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") || "").toLowerCase();
  const { pathname } = request.nextUrl;

  const isWebmailHost =
    host.startsWith("webmail.") ||
    host.includes("webmail.localhost");

  if (isWebmailHost) {
    if (pathname === "/") {
      const url = request.nextUrl.clone();
      url.pathname = "/webmail";
      return NextResponse.rewrite(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/|storage/|hooks/).*)",
  ],
};
