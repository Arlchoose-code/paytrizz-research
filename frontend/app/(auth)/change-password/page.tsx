"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { AuthUser } from "@/types";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/card";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then((res) => setUser(res.data || null))
      .catch(() => router.replace("/login"));
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 10) {
      toast.error("New password must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<AuthUser>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      toast.success("Password updated! Your workspace is now unlocked.");
      const role = res.data?.role || user?.role;
      router.replace(role === "admin" ? "/admin" : "/portal");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <span className="eyebrow-label">Account Security</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Set a new password</h1>
        <p className="text-sm text-[#5A6068]">
          Choose a strong password (minimum 10 characters) to unlock your dashboard and webmail.
        </p>
      </div>

      {user?.must_change_password && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>First-time login detected. Portal and Webmail remain locked until you replace your temporary password.</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="cp-current">Current / Temporary Password</Label>
          <PasswordInput id="cp-current" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cp-new">New Password (min 10 chars)</Label>
          <PasswordInput id="cp-new" required minLength={10} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cp-confirm">Confirm New Password</Label>
          <PasswordInput id="cp-confirm" required minLength={10} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <Button type="submit" variant="accent" className="w-full h-11" disabled={loading}>
          {loading ? "Updating…" : "Save Password & Continue"}
        </Button>
      </form>
    </div>
  );
}
