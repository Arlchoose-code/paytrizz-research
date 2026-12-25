"use client";

import { LayoutDashboard, User, Cpu, GitPullRequest, ShieldCheck } from "lucide-react";
import { DashboardLayout, type NavItem } from "@/components/shared/DashboardLayout";

const PORTAL_NAV: NavItem[] = [
  { group: "Workspace", label: "Dashboard", href: "/portal", icon: LayoutDashboard },
  { group: "Workspace", label: "My Profile", href: "/portal/profile", icon: User },
  { group: "Contributions", label: "My Drafts", href: "/portal/content", icon: Cpu },
  { group: "Contributions", label: "Propose Revision", href: "/portal/revisions", icon: GitPullRequest },
  { group: "Security & Mail", label: "Account & Mailboxes", href: "/portal/account", icon: ShieldCheck },
];

export function PortalShell({ children }: { children: React.ReactNode }) {
  return (
    <DashboardLayout title="Member Portal" roleRequired="member" navItems={PORTAL_NAV}>
      {children}
    </DashboardLayout>
  );
}
