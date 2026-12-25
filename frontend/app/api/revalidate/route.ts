import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET || "";
  if (!secret) {
    return NextResponse.json(
      { success: false, message: "Revalidation secret is not configured" },
      { status: 503 }
    );
  }

  let body: { secret?: string; tag?: string; paths?: string[]; path?: string } = {};
  try {
    body = (await req.json()) as { secret?: string; tag?: string; paths?: string[]; path?: string };
  } catch {
    body = {};
  }

  const provided =
    req.headers.get("x-revalidate-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    body.secret ||
    "";

  const a = Buffer.from(secret);
  const b = Buffer.from(provided);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.json(
      { success: false, message: "Invalid revalidation secret" },
      { status: 401 }
    );
  }

  const revalidated: string[] = [];
  const touch = (p: string, type?: "page" | "layout") => {
    if (!p.startsWith("/")) return;
    if (type) revalidatePath(p, type);
    else revalidatePath(p);
    revalidated.push(p);
  };

  if (body.tag) {
    const t = body.tag.toLowerCase();
    if (t === "team") {
      touch("/team", "layout");
      touch("/");
    } else if (t === "models") {
      touch("/models", "layout");
      touch("/");
    } else if (t === "work") {
      touch("/work", "layout");
      touch("/");
    } else if (t === "publications") {
      touch("/research", "layout");
      touch("/newsroom", "layout");
      touch("/");
    } else if (
      t === "settings" ||
      t === "seo" ||
      t === "socials" ||
      t === "sitemap" ||
      t.startsWith("page-")
    ) {
      touch("/", "layout");
      touch("/sitemap.xml");
      touch("/robots.txt");
    } else {
      touch("/");
    }
  } else {
    touch("/");
  }

  if (body.path) touch(body.path);
  if (Array.isArray(body.paths)) {
    for (const p of body.paths) {
      if (typeof p === "string") touch(p);
    }
  }

  return NextResponse.json({
    success: true,
    message: "Revalidated",
    data: { paths: Array.from(new Set(revalidated)) },
  });
}
