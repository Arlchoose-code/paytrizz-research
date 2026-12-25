import type { Metadata } from "next";
import { Newsreader, Plus_Jakarta_Sans, Fragment_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { getPublicSettingsMap } from "@/lib/settings";
import { formatPageTitle, resolveMediaUrl, resolveSiteUrl } from "@/lib/seo";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const fragmentMono = Fragment_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-fragment-mono",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettingsMap();
  const siteName = settings.site_name || "PayTrizz Research";
  const tagline = settings.site_tagline || "AI Research & Applied Engineering Lab";
  const sep = settings.title_separator || "|";
  const siteUrl = resolveSiteUrl(settings);
  const favicon = resolveMediaUrl(settings.favicon_url);
  const keywords = (settings.meta_keywords || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  return {
    title: {
      default: formatPageTitle(tagline, siteName, sep),
      template: "%s",
    },
    description:
      settings.site_description ||
      "PayTrizz Research builds open-weight AI models, technical research, and production software systems engineered for real-world impact.",
    keywords: keywords.length > 0 ? keywords : undefined,
    metadataBase: new URL(siteUrl),
    icons: favicon ? { icon: favicon, shortcut: favicon, apple: favicon } : undefined,
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${plusJakarta.variable} ${fragmentMono.variable}`}
    >
      <body className="min-h-screen bg-[#F7F6F2] text-[#1D2023] font-sans antialiased">
        {children}
        <Toaster
          position="top-right"
          richColors
          closeButton
          toastOptions={{
            style: {
              borderRadius: "8px",
              border: "1px solid #E5E2D9",
            },
          }}
        />
      </body>
    </html>
  );
}
