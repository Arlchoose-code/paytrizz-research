"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TwoFactorCard } from "@/components/shared/TwoFactorCard";
import { formatDateTime } from "@/lib/utils/format";

interface SessionItem {
  id: number;
  ip?: string;
  user_agent?: string;
  created_at: string;
  expires_at?: string;
  is_current?: boolean;
}

export default function AdminAccountPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [sessions, setSessions] = useState<SessionItem[]>([]);

  const loadSessions = async () => {
    try {
      const res = await apiFetch("/api/auth/sessions");
      setSessions(unwrapList<SessionItem>(res.data));
    } catch {
      setSessions([]);
    }
  };

  useEffect(() => {
    void loadSessions();
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 10) {
      toast.error("New password must be at least 10 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Password confirmation does not match");
      return;
    }
    setSavingPw(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated successfully");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update password");
    } finally {
      setSavingPw(false);
    }
  };

  const revokeSession = async (id: number) => {
    try {
      await apiFetch(`/api/auth/sessions/${id}`, { method: "DELETE" });
      toast.success("Session revoked");
      await loadSessions();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to revoke session");
    }
  };

  const revokeOthers = async () => {
    try {
      await apiFetch("/api/auth/sessions/revoke-others", { method: "POST" });
      toast.success("All other sessions signed out");
      await loadSessions();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to revoke other sessions");
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <span className="eyebrow-label mb-1 block">Security</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Account & Security</h1>
      </div>

      <form onSubmit={handlePasswordChange} className="rounded-xl border border-[#E5E2D9] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E5E2D9] pb-3">
          <ShieldCheck className="h-5 w-5 text-[#1D2023]" />
          <h2 className="font-serif text-xl">Change Password</h2>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cur-pw">Current Password</Label>
          <PasswordInput id="cur-pw" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-pw">New Password (min 10 chars)</Label>
            <PasswordInput id="new-pw" required minLength={10} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cfm-pw">Confirm New Password</Label>
            <PasswordInput id="cfm-pw" required minLength={10} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="submit" variant="accent" disabled={savingPw}>
            {savingPw ? "Updating..." : "Update Password"}
          </Button>
        </div>
      </form>

      <TwoFactorCard />

      <div className="rounded-xl border border-[#E5E2D9] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2D9] pb-3">
          <h2 className="font-serif text-xl">Active Sessions</h2>
          <Button type="button" size="sm" variant="outline" onClick={revokeOthers}>
            Sign Out Other Devices
          </Button>
        </div>
        {sessions.length === 0 ? (
          <p className="text-sm text-[#5A6068]">No active session details available.</p>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#1D2023]">{s.ip || "Unknown IP"}</span>
                    {s.is_current && <Badge variant="accent">Current</Badge>}
                  </div>
                  <div className="text-[#5A6068] truncate max-w-md">{s.user_agent || "Browser session"}</div>
                  <div className="text-[#8A8F98]">
                    Created: {formatDateTime(s.created_at)}
                    {s.expires_at ? ` | Expires: ${formatDateTime(s.expires_at)}` : ""}
                  </div>
                </div>
                {!s.is_current && (
                  <Button type="button" size="sm" variant="ghost" className="text-red-600" onClick={() => revokeSession(s.id)}>
                    <Trash2 className="h-3.5 w-3.5" /> Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
