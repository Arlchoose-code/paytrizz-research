"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api/client";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/shared/NotificationBell";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  group?: string;
}

interface DashboardLayoutProps {
  title: string;
  roleRequired: "admin" | "member";
  navItems: NavItem[];
  children: React.ReactNode;
}

export function DashboardLayout({
  title,
  roleRequired,
  navItems,
  children,
}: DashboardLayoutProps) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || "/")}`);
      return;
    }
    if (user.must_change_password) {
      router.replace("/change-password");
      return;
    }
    if (roleRequired === "admin" && user.role !== "admin") {
      toast.error("Admin access required");
      router.replace("/portal");
    }
  }, [user, loading, roleRequired, pathname, router]);

  if (loading || !user || user.must_change_password || (roleRequired === "admin" && user.role !== "admin")) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 bg-[#FCCF00] animate-pulse" />
          <span className="font-mono text-xs uppercase tracking-widest text-[#5A6068]">
            Verifying session…
          </span>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out");
    router.replace("/login");
  };

  const openWebmail = async () => {
    try {
      const res = await apiFetch<{ ticket?: string }>("/api/auth/sso/ticket", { method: "POST" });
      if (res.data?.ticket) {
        router.push(`/webmail?ticket=${encodeURIComponent(res.data.ticket)}`);
        return;
      }
    } catch {
      // fall through to direct session navigation
    }
    router.push("/webmail");
  };

  const groups = Array.from(new Set(navItems.map((n) => n.group || "Workspace")));

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#141619] text-[#E5E2D9]">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link href={roleRequired === "admin" ? "/admin" : "/portal"} className="flex items-center gap-2.5">
          <span className="inline-block h-3 w-3 bg-[#FCCF00]" />
          <span className="font-serif text-lg text-white tracking-tight">{title}</span>
        </Link>
        <button
          type="button"
          className="lg:hidden rounded-md p-1 text-white/70 hover:text-white"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto dark-scroll px-3 py-4 space-y-5">
        {groups.map((grp) => (
          <div key={grp} className="space-y-1">
            <div className="px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
              {grp}
            </div>
            {navItems
              .filter((n) => (n.group || "Workspace") === grp)
              .map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/admin" || item.href === "/portal"
                    ? pathname === item.href
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                      active
                        ? "bg-[#FCCF00] text-[#1D2023] font-semibold"
                        : "text-white/75 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <Link href="/" className="inline-flex items-center gap-1 text-white/60 hover:text-[#FCCF00]">
            Public Site <ExternalLink className="h-3 w-3" />
          </Link>
          <button
            type="button"
            onClick={openWebmail}
            className="inline-flex items-center gap-1 text-white/60 hover:text-[#FCCF00]"
          >
            Webmail <ExternalLink className="h-3 w-3" />
          </button>
        </div>
        <div className="rounded-lg bg-white/5 px-3 py-2">
          <div className="text-xs font-medium text-white truncate">{user.name}</div>
          <div className="text-[11px] font-mono text-white/50 truncate">{user.email}</div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleLogout}
          className="w-full border-white/15 bg-transparent text-white hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F6F2]">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      <div
        className={cn(
          "fixed inset-0 z-50 lg:hidden flex transition-opacity duration-300 ease-out",
          sidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        aria-hidden={!sidebarOpen}
      >
        <div
          className={cn(
            "w-64 h-full shadow-2xl transition-transform duration-300 ease-out",
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          {sidebarContent}
        </div>
        <button
          type="button"
          aria-label="Close overlay"
          className="flex-1 bg-black/50 backdrop-blur-[1px]"
          onClick={() => setSidebarOpen(false)}
        />
      </div>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-[#E5E2D9] bg-[#FAFAF7]/95 backdrop-blur px-4 py-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="rounded-lg border border-[#D4D0C5] p-1.5 text-[#1D2023]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-serif text-base text-[#1D2023]">{title}</span>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              type="button"
              onClick={openWebmail}
              className="text-xs font-mono uppercase text-[#5A6068] hover:text-[#1D2023]"
            >
              Mail
            </button>
          </div>
        </header>

        <div className="hidden lg:flex items-center justify-end gap-3 border-b border-[#E5E2D9] bg-[#FAFAF7]/80 px-8 py-2.5 sticky top-0 z-20 backdrop-blur">
          <span className="font-mono text-[11px] text-[#5A6068] mr-auto">{user.name}</span>
          <NotificationBell />
        </div>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
