"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/button";

function UnsubscribeInner() {
  const params = useSearchParams();
  const token = (params.get("token") || "").trim();

  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleConfirm = async () => {
    setStatus("loading");
    setMessage("");
    try {
      await apiFetch("/api/newsletter/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      setStatus("done");
      setMessage("You have been unsubscribed from PayTrizz Research dispatches.");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Could not process unsubscribe request.");
    }
  };

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-lg">
      <div className="rounded-3xl border border-[#E5E2D9] bg-white p-8 space-y-5 text-center shadow-sm">
        <span className="eyebrow-label">Newsletter Preferences</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Unsubscribe</h1>

        {!token ? (
          <div className="space-y-4">
            <AlertCircle className="h-10 w-10 text-amber-600 mx-auto" />
            <p className="text-sm text-[#5A6068] leading-relaxed">
              This unsubscribe link is missing a valid token. Please click the Unsubscribe link at the bottom of any PayTrizz Research newsletter email.
            </p>
            <Link href="/" className="inline-block text-sm font-medium underline decoration-[#FCCF00] decoration-2">
              Return to Homepage
            </Link>
          </div>
        ) : status === "done" ? (
          <div className="space-y-4">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
            <p className="text-sm text-[#2A2E33]">{message}</p>
            <Link href="/" className="inline-block text-sm font-medium underline decoration-[#FCCF00] decoration-2">
              Return to Homepage
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-[#5A6068] leading-relaxed">
              Click below to stop receiving newsletter dispatches from PayTrizz Research.
            </p>
            {status === "error" && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 text-left">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}
            <Button
              type="button"
              variant="default"
              className="w-full"
              disabled={status === "loading"}
              onClick={() => void handleConfirm()}
            >
              {status === "loading" ? "Processing..." : "Confirm Unsubscribe"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function NewsletterUnsubscribePage() {
  return (
    <Suspense fallback={<div className="pt-32 text-center text-sm text-[#5A6068]">Loading...</div>}>
      <UnsubscribeInner />
    </Suspense>
  );
}
