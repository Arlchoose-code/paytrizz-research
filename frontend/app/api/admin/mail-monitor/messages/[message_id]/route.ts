import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

type Ctx = { params: Promise<{ message_id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { message_id } = await ctx.params;
  return proxyToBackend(req, `/api/admin/mail-monitor/messages/${encodeURIComponent(message_id)}`);
}


