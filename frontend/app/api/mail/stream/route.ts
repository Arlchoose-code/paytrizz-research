import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return proxyToBackend(req, "/api/mail/stream", { streaming: true });
}


