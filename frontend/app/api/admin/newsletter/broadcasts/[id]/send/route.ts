import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  return proxyToBackend(req, `/api/admin/newsletter/broadcasts/${encodeURIComponent(id)}/send`);
}
