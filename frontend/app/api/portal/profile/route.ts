import { NextRequest } from "next/server";
import { proxyToBackend } from "@/lib/api/bff";

export async function GET(req: NextRequest) {
  return proxyToBackend(req, "/api/portal/profile");
}

export async function PUT(req: NextRequest) {
  return proxyToBackend(req, "/api/portal/profile");
}


