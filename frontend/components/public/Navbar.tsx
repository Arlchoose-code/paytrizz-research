"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { SplitPillButton } from "@/components/shared/SplitPillButton";

const GlobalSearchDialog = dynamic(
  () => import("./GlobalSearchDialog").then((m) => m.GlobalSearchDialog),
  { ssr: false }
);

interface NavbarProps {
  siteName: string;
  logoUrl?: string;
  activePageKeys?: string[];
}

const NAV_ITEMS = [
  { key: "models", label: "Models", href: "/models" },
  { key: "work", label: "Work", href: "/work" },
  { key: "research", label: "Research", href: "/research" },
  { key: "newsroom", label: "Newsroom", href: "/newsroom" },
  { key: "team", label: "Team", href: "/team" },
  { key: "about", label: "About", href: "/about" },
];

export function Navbar({ siteName, logoUrl, activePageKeys }: NavbarProps) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const allowed = activePageKeys ? new Set(activePageKeys) : null;
  const navLinks = allowed ? NAV_ITEMS.filter((n) => allowed.has(n.key)) : NAV_ITEMS;
  const showContact = !allowed || allowed.has("contact");

  return (
    <>
    <header className="fixed top-0 inset-x-0 z-40 px-3 sm:px-6 pt-3 sm:pt-4 pointer-events-none">
      <div
        className={cn(
          "mx-auto max-w-6xl border overflow-hidden transition-[background-color,border-color,border-radius,box-shadow] duration-300 ease-out pointer-events-auto",
          mobileOpen ? "rounded-[28px] shadow-[0_16px_40px_rgba(29,32,35,0.12)]" : "rounded-[32px]",
          scrolled || mobileOpen
            ? "bg-[#FAFAF7]/95 backdrop-blur-md border-[#D4D0C5] shadow-[0_8px_30px_rgba(29,32,35,0.08)]"
            : "bg-[#FAFAF7]/80 backdrop-blur-md border-[#E5E2D9]/90"
        )}
      >
        <div className="flex h-14 sm:h-16 items-center justify-between px-4 sm:px-6 gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            {logoUrl ? (
              <img src={logoUrl} alt={siteName} className="h-7 w-auto object-contain" />
            ) : (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#1D2023]">
                <span className="h-3 w-3 bg-[#FCCF00]" />
              </span>
            )}
            <span className="font-serif text-lg sm:text-xl font-medium tracking-tight text-[#1D2023]">
              {siteName}
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((item) => {
              const isActive = item.href !== "/" && pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={cn(
                    "rounded-full px-3.5 py-2 text-sm transition-colors duration-200",
                    isActive ? "bg-[#EFECE3] text-[#1D2023] font-medium" : "text-[#2A2E33] hover:bg-[#EFECE3]/70 active:bg-[#EFECE3]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Quick search"
              className="btn-sweep btn-sweep-yellow inline-flex h-9 items-center gap-2 rounded-full border border-[#D4D0C5] bg-white/80 px-3 text-xs text-[#5A6068] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden lg:inline rounded bg-[#EFECE3] px-1.5 py-0.5 font-mono text-[10px] text-[#5A6068]">
                Ctrl K
              </kbd>
            </button>
            {showContact && <SplitPillButton href="/contact">Contact Lab</SplitPillButton>}
          </div>

          <div className="lg:hidden flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Quick search"
              className="btn-sweep btn-sweep-yellow inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D4D0C5] bg-white/80 text-[#1D2023] cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="btn-sweep btn-sweep-yellow relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D4D0C5] bg-white/80 text-[#1D2023] cursor-pointer"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
            <Menu
              className={cn(
                "h-4 w-4 absolute transition-all duration-200 ease-out",
                mobileOpen ? "opacity-0 rotate-90 scale-75" : "opacity-100 rotate-0 scale-100"
              )}
            />
            <X
              className={cn(
                "h-4 w-4 absolute transition-all duration-200 ease-out",
                mobileOpen ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-75"
              )}
            />
          </button>
          </div>
        </div>

        {/* Smooth CSS Grid Accordion Mobile Menu */}
        <div
          className={cn(
            "lg:hidden grid transition-[grid-template-rows,opacity] duration-300 ease-out",
            mobileOpen ? "grid-rows-[1fr] opacity-100 pointer-events-auto" : "grid-rows-[0fr] opacity-0 pointer-events-none"
          )}
        >
          <div className="overflow-hidden">
            <div
              className={cn(
                "border-t border-[#E5E2D9] px-5 py-4 space-y-3 bg-[#FAFAF7] transition-transform duration-300 ease-out",
                mobileOpen ? "translate-y-0" : "-translate-y-2"
              )}
            >
              <div className="grid gap-1">
                {navLinks.map((item, idx) => {
                  const isActive = item.href !== "/" && pathname?.startsWith(item.href);
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      style={{
                        transitionDelay: mobileOpen ? `${Math.min(idx * 30, 180)}ms` : "0ms",
                      }}
                      className={cn(
                        "rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ease-out active:bg-[#FFF5C2] active:text-[#1D2023]",
                        mobileOpen ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0",
                        isActive ? "bg-[#EFECE3] text-[#1D2023]" : "text-[#1D2023] hover:bg-[#EFECE3]"
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
              {showContact && (
                <div className="pt-2">
                  <SplitPillButton href="/contact" className="w-full">
                    Contact Lab
                  </SplitPillButton>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
    {searchOpen && (
      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    )}
    </>
  );
}
