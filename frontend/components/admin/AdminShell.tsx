"use client";

import {
  LayoutDashboard,
  Users,
  Cpu,
  Briefcase,
  BookOpen,
  CheckSquare,
  Inbox,
  Newspaper,
  FileText,
  Share2,
  Image as ImageIcon,
  Mail,
  Settings,
  ShieldCheck,
  Eye,
  ScrollText,
  Activity,
  UserCog,
} from "lucide-react";
import { DashboardLayout, type NavItem } from "@/components/shared/DashboardLayout";

const ADMIN_NAV: NavItem[] = [
  { group: "Overview", label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { group: "Lab Content", label: "AI Models", href: "/admin/models", icon: Cpu },
  { group: "Lab Content", label: "Applied Work", href: "/admin/work", icon: Briefcase },
  { group: "Lab Content", label: "Publications", href: "/admin/publications", icon: BookOpen },
  { group: "Lab Content", label: "Approvals", href: "/admin/approvals", icon: CheckSquare },
  { group: "Lab Content", label: "Team Members", href: "/admin/team", icon: Users },
  { group: "Lab Content", label: "Media Library", href: "/admin/media", icon: ImageIcon },
  { group: "Communications", label: "Inquiries", href: "/admin/inquiries", icon: Inbox },
  { group: "Communications", label: "Newsletter", href: "/admin/newsletter", icon: Newspaper },
  { group: "Communications", label: "Email Templates & Outbox", href: "/admin/emails", icon: Mail },
  { group: "Site & SEO", label: "Pages & SEO", href: "/admin/pages", icon: FileText },
  { group: "Site & SEO", label: "Social Links", href: "/admin/socials", icon: Share2 },
  { group: "Site & SEO", label: "Settings", href: "/admin/settings", icon: Settings },
  { group: "Mail Governance", label: "Mail Settings", href: "/admin/mail-settings", icon: ShieldCheck },
  { group: "Mail Governance", label: "Mail Monitor", href: "/admin/mail-monitor", icon: Eye },
  { group: "Mail Governance", label: "Mail Logs", href: "/admin/mail-logs", icon: ScrollText },
  { group: "Mail Governance", label: "Audit Logs", href: "/admin/audit-logs", icon: Activity },
  { group: "Account", label: "Account & Security", href: "/admin/account", icon: UserCog },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <DashboardLayout title="PayTrizz Admin" roleRequired="admin" navItems={ADMIN_NAV}>
      {children}
    </DashboardLayout>
  );
}
