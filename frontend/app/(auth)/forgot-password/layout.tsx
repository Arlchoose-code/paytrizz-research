import React from "react";
import { buildPrivatePageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildPrivatePageMetadata("Forgot Password");
}

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
