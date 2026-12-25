import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ key: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { key } = await ctx.params;
  return proxyToBackend(req, `/api/pages/${encodeURIComponent(key)}`);
}


