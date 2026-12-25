"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/card";
import { TurnstileWidget } from "@/components/shared/TurnstileWidget";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<Record<string, string>>("/api/settings")
      .then((res) => setTurnstileEnabled(String(res.data?.feature_turnstile) === "true"))
      .catch(() => {});
  }, []);

  const handleToken = useCallback((t: string) => setTurnstileToken(t), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          turnstile_token: turnstileEnabled ? turnstileToken : undefined,
        }),
      });
      setSent(true);
      toast.success("If an account exists, a reset link has been queued.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process request");
      if (turnstileEnabled) setResetSignal((s) => s + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <span className="eyebrow-label">Password Recovery</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Reset your password</h1>
      </div>

      {sent ? (
        <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p>If an active account matches <strong>{email}</strong>, we have sent a password reset link.</p>
          <Link href="/login" className="inline-block font-medium underline decoration-[#FCCF00] decoration-2">
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="fp-email">Account Email</Label>
            <Input id="fp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@paytrizz.com" />
          </div>
          <TurnstileWidget enabled={turnstileEnabled} onToken={handleToken} resetSignal={resetSignal} />
          <Button type="submit" variant="accent" className="w-full h-11" disabled={loading || (turnstileEnabled && !turnstileToken)}>
            {loading ? "Sending..." : "Send Reset Link"}
          </Button>
          <div className="text-center">
            <Link href="/login" className="text-xs text-[#5A6068] hover:text-[#1D2023]">Return to Sign In</Link>
          </div>
        </form>
      )}
    </div>
  );
}
