import type { Metadata } from "next";
import Link from "next/link";
import { buildPrivatePageMetadata } from "@/lib/seo";
import { getPublicSettingsMap } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivatePageMetadata("Account");
}

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const settings = await getPublicSettingsMap();
  const siteName = settings.site_name || "PayTrizz Research";

  return (
    <div className="min-h-screen bg-[#F7F6F2] flex flex-col items-center justify-center px-4 py-12">
      <Link href="/" className="mb-8 inline-flex items-center gap-2.5">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#1D2023]">
          <span className="h-3.5 w-3.5 bg-[#FCCF00]" />
        </span>
        <span className="font-serif text-2xl font-medium tracking-tight text-[#1D2023]">
          {siteName}
        </span>
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-[#E5E2D9] bg-white p-7 sm:p-8 shadow-sm">
        {children}
      </div>
      <Link href="/" className="mt-6 font-mono text-xs uppercase tracking-widest text-[#5A6068] hover:text-[#1D2023]">
        ← Back to Public Site
      </Link>
    </div>
  );
}
