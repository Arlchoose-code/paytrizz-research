import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

export async function GET(req: NextRequest) {
  return proxyToBackend(req, "/api/portal/publications");
}

export async function POST(req: NextRequest) {
  return proxyToBackend(req, "/api/portal/publications");
}


