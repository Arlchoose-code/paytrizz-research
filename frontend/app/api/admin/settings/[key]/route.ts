import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ key: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { key } = await ctx.params;
  return proxyToBackend(req, `/api/admin/settings/${encodeURIComponent(key)}`);
}


