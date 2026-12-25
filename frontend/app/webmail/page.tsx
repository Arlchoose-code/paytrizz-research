import { Suspense } from "react";
import type { Metadata } from "next";
import { WebmailClient } from "@/components/mail/WebmailClient";
import { buildPrivatePageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivatePageMetadata("Webmail");
}

export default function WebmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2]">
          <div className="w-6 h-6 bg-[#FCCF00] animate-pulse" />
        </div>
      }
    >
      <WebmailClient />
    </Suspense>
  );
}
