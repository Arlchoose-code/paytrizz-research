import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  return proxyToBackend(req, `/api/admin/publications/${encodeURIComponent(id)}`);
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  return proxyToBackend(req, `/api/admin/publications/${encodeURIComponent(id)}`);
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  return proxyToBackend(req, `/api/admin/publications/${encodeURIComponent(id)}`);
}


