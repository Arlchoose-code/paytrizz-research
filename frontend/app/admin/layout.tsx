import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { buildPrivatePageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivatePageMetadata("Admin");
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
