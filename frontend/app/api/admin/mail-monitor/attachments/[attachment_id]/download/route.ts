import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ attachment_id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { attachment_id } = await ctx.params;
  return proxyToBackend(req, `/api/admin/mail-monitor/attachments/${encodeURIComponent(attachment_id)}/download`);
}


