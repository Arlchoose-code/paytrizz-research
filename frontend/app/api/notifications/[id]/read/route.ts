import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return proxyToBackend(req, `/api/notifications/${encodeURIComponent(id)}/read`);
}
