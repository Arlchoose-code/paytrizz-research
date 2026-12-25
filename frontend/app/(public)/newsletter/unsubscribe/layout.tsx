import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("newsletter", {
    title: "Unsubscribe",
    description: "Manage your PayTrizz Research newsletter subscription preferences.",
    path: "/newsletter/unsubscribe",
  });
}

export default function UnsubscribeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
