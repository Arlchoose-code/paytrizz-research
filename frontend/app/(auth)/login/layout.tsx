import React from "react";
import { buildPrivatePageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildPrivatePageMetadata("Sign In");
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
