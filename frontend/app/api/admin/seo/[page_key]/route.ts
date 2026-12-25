import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ page_key: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { page_key } = await ctx.params;
  return proxyToBackend(req, `/api/admin/seo/${encodeURIComponent(page_key)}`);
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { page_key } = await ctx.params;
  return proxyToBackend(req, `/api/admin/seo/${encodeURIComponent(page_key)}`);
}


