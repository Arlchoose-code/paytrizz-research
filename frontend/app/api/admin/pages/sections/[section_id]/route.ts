import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ section_id: string }> };

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { section_id } = await ctx.params;
  return proxyToBackend(req, `/api/admin/pages/sections/${encodeURIComponent(section_id)}`);
}


