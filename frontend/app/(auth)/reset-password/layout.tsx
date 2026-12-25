import React from "react";
import { buildPrivatePageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildPrivatePageMetadata("Reset Password");
}

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
