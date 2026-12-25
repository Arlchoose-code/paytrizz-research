import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

export async function POST(req: NextRequest) {
  return proxyToBackend(req, "/api/admin/reserved-mail-names");
}


