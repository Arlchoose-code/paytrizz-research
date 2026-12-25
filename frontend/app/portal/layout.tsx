import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/PortalShell";
import { buildPrivatePageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivatePageMetadata("Member Portal");
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell>{children}</PortalShell>;
}
