import React from "react";
import { buildPrivatePageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildPrivatePageMetadata("Change Password");
}

export default function ChangePasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
