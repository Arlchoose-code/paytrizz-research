"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { AuthUser } from "@/types";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/card";
import { TurnstileWidget } from "@/components/shared/TurnstileWidget";

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    apiFetch<Record<string, string>>("/api/settings")
      .then((res) => setTurnstileEnabled(String(res.data?.feature_turnstile) === "true"))
      .catch(() => {});
  }, []);

  const handleToken = useCallback((t: string) => setTurnstileToken(t), []);

  const completeLogin = (user: AuthUser) => {
    if (user.must_change_password) {
      toast.info("Please set a new password to activate your account.");
      router.replace("/change-password");
      return;
    }
    toast.success(`Welcome back, ${user.name}`);
    if (nextUrl.startsWith("/") && !nextUrl.startsWith("//")) {
      router.replace(nextUrl);
    } else {
      router.replace(user.role === "admin" ? "/admin" : "/portal");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{
        user?: AuthUser;
        requires_2fa?: boolean;
        challenge_token?: string;
        masked_email?: string;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          password,
          turnstile_token: turnstileEnabled ? turnstileToken : undefined,
        }),
      });
      if (res.data?.requires_2fa && res.data.challenge_token) {
        setChallengeToken(res.data.challenge_token);
        setMaskedEmail(res.data.masked_email || "your email");
        toast.info(`Verification code sent to ${res.data.masked_email || "your email"}`);
        return;
      }
      const user = res.data?.user;
      if (!user) throw new Error("Invalid login response");
      completeLogin(user);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid email or password");
      if (turnstileEnabled) setResetSignal((s) => s + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/auth/2fa/verify-login", {
        method: "POST",
        body: JSON.stringify({
          challenge_token: challengeToken,
          code: otpCode.trim(),
        }),
      });
      const user = res.data?.user;
      if (!user) throw new Error("Invalid verification response");
      completeLogin(user);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid verification code");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await apiFetch("/api/auth/2fa/resend-login", {
        method: "POST",
        body: JSON.stringify({ challenge_token: challengeToken }),
      });
      toast.success("New verification code sent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Please wait before resending");
    } finally {
      setResending(false);
    }
  };

  if (challengeToken) {
    return (
      <div className="space-y-6">
        <div className="space-y-1.5">
          <span className="eyebrow-label">Two-Factor Verification</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Check your email</h1>
          <p className="text-sm text-[#5A6068]">
            Enter the 6-digit code sent to <strong className="text-[#1D2023]">{maskedEmail}</strong> (or use a backup recovery code).
          </p>
        </div>

        <form onSubmit={handleVerify2FA} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-otp">Verification Code</Label>
            <Input
              id="login-otp"
              required
              autoFocus
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="123456 or XXXX-XXXX"
              className="font-mono tracking-widest"
            />
          </div>
          <Button type="submit" variant="accent" className="w-full h-11" disabled={loading}>
            {loading ? "Verifying..." : "Verify & Sign In"}
          </Button>
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setChallengeToken("");
                setOtpCode("");
              }}
              className="text-[#5A6068] hover:text-[#1D2023] cursor-pointer"
            >
              Back to Sign In
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={resending}
              className="text-[#1D2023] underline decoration-[#FCCF00] cursor-pointer disabled:opacity-50"
            >
              {resending ? "Sending..." : "Resend Code"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <span className="eyebrow-label">Workspace Sign In</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Sign in to the Lab</h1>
        <p className="text-sm text-[#5A6068]">Access Admin, Member Portal, or Webmail.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@paytrizz.com"
          />
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="login-password">Password</Label>
            <Link href="/forgot-password" className="text-xs text-[#5A6068] hover:text-[#1D2023] underline decoration-[#FCCF00]">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="login-password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••"
          />
        </div>
        <TurnstileWidget enabled={turnstileEnabled} onToken={handleToken} resetSignal={resetSignal} />
        <Button type="submit" variant="accent" className="w-full h-11" disabled={loading || (turnstileEnabled && !turnstileToken)}>
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-8 text-center text-sm text-[#5A6068]">Loading...</div>}>
      <LoginInner />
    </Suspense>
  );
}
