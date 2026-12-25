"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/card";

function UnsubscribeInner() {
  const params = useSearchParams();
  const initialEmail = params.get("email") || "";
  const token = params.get("token") || "";

  const [email, setEmail] = useState(initialEmail);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const submit = async (em: string, tk: string) => {
    setStatus("loading");
    try {
      await apiFetch("/api/newsletter/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ email: em.trim(), token: tk.trim() || undefined }),
      });
      setStatus("done");
      setMessage("You have been unsubscribed from PayTrizz Research dispatches.");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Could not process unsubscribe request.");
    }
  };

  useEffect(() => {
    if (initialEmail && token) {
      void submit(initialEmail, token);
    }
  }, [initialEmail, token]);

  return (
    <div className="pt-32 pb-20 px-4 sm:px-6 mx-auto max-w-lg">
      <div className="rounded-3xl border border-[#E5E2D9] bg-white p-8 space-y-5 text-center shadow-sm">
        <span className="eyebrow-label">Newsletter Preferences</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Unsubscribe</h1>

        {status === "done" ? (
          <div className="space-y-4">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
            <p className="text-sm text-[#2A2E33]">{message}</p>
            <Link href="/" className="inline-block text-sm font-medium underline decoration-[#FCCF00] decoration-2">
              Return to Homepage
            </Link>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(email, token);
            }}
            className="space-y-4 text-left"
          >
            <p className="text-sm text-[#5A6068] text-center">
              Enter the email address you wish to remove from our research dispatch list.
            </p>
            {status === "error" && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="unsub-email">Email Address</Label>
              <Input
                id="unsub-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organization.com"
              />
            </div>
            <Button type="submit" variant="default" className="w-full" disabled={status === "loading"}>
              {status === "loading" ? "Processing..." : "Confirm Unsubscribe"}
            </Button>
          </form>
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
