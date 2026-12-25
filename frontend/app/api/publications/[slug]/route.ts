import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { slug } = await ctx.params;
  return proxyToBackend(req, `/api/publications/${encodeURIComponent(slug)}`);
}


