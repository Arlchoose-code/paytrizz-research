"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Mail, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { AuthUser } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/card";

export function TwoFactorCard() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const [personalEmail, setPersonalEmail] = useState("");
  const [codeSentTo, setCodeSentTo] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [busy, setBusy] = useState(false);

  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showDisable, setShowDisable] = useState(false);
  const [showRegen, setShowRegen] = useState(false);

  const loadMe = async () => {
    try {
      const res = await apiFetch<AuthUser>("/api/auth/me");
      if (res.data) {
        setUser(res.data);
        setPersonalEmail(res.data.two_factor_email || res.data.email || "");
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMe();
  }, []);

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ masked_email?: string }>("/api/auth/2fa/send-enable-code", {
        method: "POST",
        body: JSON.stringify({ email: personalEmail.trim() }),
      });
      setCodeSentTo(res.data?.masked_email || personalEmail.trim());
      toast.success("Verification code sent to your email");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send code");
    } finally {
      setBusy(false);
    }
  };

  const confirmEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ two_factor_enabled: boolean; two_factor_email: string; backup_codes: string[] }>(
        "/api/auth/2fa/enable",
        {
          method: "POST",
          body: JSON.stringify({ code: verifyCode.trim() }),
        }
      );
      setBackupCodes(res.data?.backup_codes || []);
      setCodeSentTo("");
      setVerifyCode("");
      toast.success("Email 2FA enabled!");
      await loadMe();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid code");
    } finally {
      setBusy(false);
    }
  };

  const disable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch("/api/auth/2fa/disable", {
        method: "POST",
        body: JSON.stringify({ password: passwordConfirm }),
      });
      setPasswordConfirm("");
      setShowDisable(false);
      setBackupCodes([]);
      toast.success("Email 2FA disabled");
      await loadMe();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to disable 2FA");
    } finally {
      setBusy(false);
    }
  };

  const regenerateCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ backup_codes: string[] }>("/api/auth/2fa/recovery-codes", {
        method: "POST",
        body: JSON.stringify({ password: passwordConfirm }),
      });
      setBackupCodes(res.data?.backup_codes || []);
      setPasswordConfirm("");
      setShowRegen(false);
      toast.success("Backup codes regenerated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to regenerate backup codes");
    } finally {
      setBusy(false);
    }
  };

  const copyBackupCodes = async () => {
    try {
      await navigator.clipboard.writeText(backupCodes.join("\n"));
      setCopied(true);
      toast.success("Backup codes copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Failed to copy");
    }
  };

  if (loading) return null;
  const enabled = Boolean(user?.two_factor_enabled);

  return (
    <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2D9] pb-3">
        <div className="flex items-center gap-2">
          {enabled ? (
            <ShieldCheck className="h-5 w-5 text-emerald-700" />
          ) : (
            <Mail className="h-5 w-5 text-[#1D2023]" />
          )}
          <h2 className="font-serif text-xl text-[#1D2023]">Two-Factor Authentication (Email OTP)</h2>
        </div>
        <Badge variant={enabled ? "success" : "soft"}>
          {enabled ? "Enabled" : "Disabled"}
        </Badge>
      </div>

      <p className="text-xs text-[#5A6068] leading-relaxed">
        Whenever you sign in, we send a 6-digit verification code to your personal email address (never inside your lab inbox) so your account stays protected even if your password is exposed.
      </p>

      {backupCodes.length > 0 && (
        <div className="rounded-xl border border-[#FCCF00] bg-[#FFFDF0] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[#1D2023]">
              Save your 8 backup recovery codes (shown only once)
            </div>
            <Button type="button" size="sm" variant="outline" onClick={copyBackupCodes}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy All"}
            </Button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs text-[#1D2023]">
            {backupCodes.map((c) => (
              <code key={c} className="rounded-md border border-[#E5E2D9] bg-white px-2.5 py-1.5 text-center">
                {c}
              </code>
            ))}
          </div>
        </div>
      )}

      {!enabled ? (
        <div className="space-y-4">
          <form onSubmit={sendCode} className="flex flex-col sm:flex-row gap-2.5 sm:items-end">
            <div className="flex-1 space-y-1">
              <Label htmlFor="2fa-email">Personal Email Address</Label>
              <Input
                id="2fa-email"
                type="email"
                required
                value={personalEmail}
                onChange={(e) => setPersonalEmail(e.target.value)}
                placeholder="your.name@gmail.com"
              />
            </div>
            <Button type="submit" variant="accent" disabled={busy}>
              <Mail className="h-4 w-4" />
              {codeSentTo ? "Resend Code" : "Send Verification Code"}
            </Button>
          </form>

          {codeSentTo && (
            <form onSubmit={confirmEnable} className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 space-y-3">
              <p className="text-xs text-[#5A6068]">
                Enter the 6-digit code sent to <strong className="text-[#1D2023]">{codeSentTo}</strong>.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Input
                  required
                  maxLength={8}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="123456"
                  className="bg-white font-mono tracking-widest max-w-[200px]"
                />
                <Button type="submit" variant="default" disabled={busy}>
                  Verify & Enable 2FA
                </Button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-4 py-3 text-xs text-[#2A2E33]">
            Verification codes are sent to <strong className="font-mono">{user?.two_factor_email || user?.email}</strong>.
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setShowRegen((v) => !v);
                setShowDisable(false);
                setPasswordConfirm("");
              }}
            >
              Regenerate Backup Codes
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => {
                setShowDisable((v) => !v);
                setShowRegen(false);
                setPasswordConfirm("");
              }}
            >
              <ShieldOff className="h-3.5 w-3.5" /> Disable 2FA
            </Button>
          </div>

          {showDisable && (
            <form onSubmit={disable2FA} className="rounded-xl border border-red-200 bg-red-50/60 p-4 space-y-3 max-w-sm">
              <Label htmlFor="disable-2fa-pw">Confirm current password to disable 2FA</Label>
              <PasswordInput id="disable-2fa-pw" required value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} />
              <Button type="submit" size="sm" variant="destructive" disabled={busy}>
                Confirm Disable
              </Button>
            </form>
          )}

          {showRegen && (
            <form onSubmit={regenerateCodes} className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 space-y-3 max-w-sm">
              <Label htmlFor="regen-2fa-pw">Confirm current password to regenerate backup codes</Label>
              <PasswordInput id="regen-2fa-pw" required value={passwordConfirm} onChange={(e) => setPasswordConfirm(e.target.value)} />
              <Button type="submit" size="sm" variant="default" disabled={busy}>
                Generate New Codes
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
