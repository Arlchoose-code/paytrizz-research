"use client";

import React, { useEffect, useState } from "react";
import { MailPlus, Pencil, RotateCcw, Star, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import { useAuth } from "@/hooks/useAuth";
import type { Mailbox } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/card";
import { MailPolicyDialog } from "@/components/shared/MailPolicyDialog";
import { TwoFactorCard } from "@/components/shared/TwoFactorCard";
import { MAILBOX_COLORS } from "@/components/mail/mailUtils";
import { formatDateTime } from "@/lib/utils/format";

interface SessionItem {
  id: number;
  user_agent: string;
  ip: string;
  is_current: boolean;
  created_at: string;
  expires_at?: string;
}

export default function PortalAccountPage() {
  const { user, refresh } = useAuth();
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [policyLoading, setPolicyLoading] = useState(false);

  const [localPart, setLocalPart] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [editingBoxId, setEditingBoxId] = useState<number | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editColor, setEditColor] = useState("#FCCF00");
  const [editSig, setEditSig] = useState("");
  const [editAutoEnabled, setEditAutoEnabled] = useState(false);
  const [editAutoSubject, setEditAutoSubject] = useState("");
  const [editAutoBody, setEditAutoBody] = useState("");
  const [editAutoStart, setEditAutoStart] = useState("");
  const [editAutoEnd, setEditAutoEnd] = useState("");

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");

  const load = async () => {
    const [mRes, sRes] = await Promise.all([
      apiFetch<{ active?: Mailbox[]; deleted?: Mailbox[] } | Mailbox[]>("/api/mail/mailboxes").catch(() => ({ data: [] as Mailbox[] })),
      apiFetch("/api/auth/sessions").catch(() => ({ data: [] })),
    ]);
    const rawBoxes = mRes.data;
    const boxList = Array.isArray(rawBoxes)
      ? rawBoxes
      : [...(rawBoxes?.active || []), ...(rawBoxes?.deleted || [])];
    setMailboxes(boxList);
    setSessions(unwrapList<SessionItem>(sRes.data));
  };

  useEffect(() => {
    void load();
  }, []);

  const createMailbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.mail_policy_accepted_at) {
      setPolicyOpen(true);
      return;
    }
    try {
      await apiFetch("/api/mail/mailboxes", {
        method: "POST",
        body: JSON.stringify({
          local_part: localPart.trim().toLowerCase(),
          display_name: displayName.trim() || user?.name || localPart,
        }),
      });
      toast.success(`Created ${localPart}@paytrizz.com!`);
      setLocalPart("");
      setDisplayName("");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create mailbox");
    }
  };

  const saveMailboxEdit = async (id: number) => {
    try {
      await apiFetch(`/api/mail/mailboxes/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          display_name: editDisplayName.trim(),
          color: editColor,
          signature_html: editSig,
          auto_reply_enabled: editAutoEnabled,
          auto_reply_subject: editAutoSubject.trim(),
          auto_reply_body: editAutoBody,
          auto_reply_start_at: editAutoStart ? new Date(editAutoStart).toISOString() : "",
          auto_reply_end_at: editAutoEnd ? new Date(editAutoEnd).toISOString() : "",
        }),
      });
      toast.success("Mailbox updated");
      setEditingBoxId(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update mailbox");
    }
  };

  const setDefaultMailbox = async (id: number) => {
    try {
      await apiFetch(`/api/mail/mailboxes/${id}`, {
        method: "PUT",
        body: JSON.stringify({ is_default: true }),
      });
      toast.success("Default mailbox updated");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to set default mailbox");
    }
  };

  const deleteMailbox = async (id: number) => {
    try {
      await apiFetch(`/api/mail/mailboxes/${id}`, { method: "DELETE" });
      toast.success("Mailbox moved to quarantine (recoverable during retention period)");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete mailbox");
    }
  };

  const restoreMailbox = async (id: number) => {
    try {
      await apiFetch(`/api/mail/mailboxes/${id}/restore`, { method: "POST" });
      toast.success("Mailbox restored");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to restore mailbox");
    }
  };

  const acceptPolicy = async () => {
    setPolicyLoading(true);
    try {
      await apiFetch("/api/auth/accept-mail-policy", { method: "POST" });
      await refresh();
      setPolicyOpen(false);
      toast.success("Mail policy accepted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to accept policy");
    } finally {
      setPolicyLoading(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPw !== confirmPw) {
      toast.error("New password confirmation does not match");
      return;
    }
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: curPw, new_password: newPw, confirm_password: confirmPw }),
      });
      setCurPw("");
      setNewPw("");
      setConfirmPw("");
      toast.success("Password updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to change password");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <span className="eyebrow-label mb-1 block">Self-Service</span>
        <h1 className="font-serif text-3xl text-[#1D2023]">Account, Mailboxes & Sessions</h1>
      </div>

      {/* Self-Service @paytrizz.com Mailboxes */}
      <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-5">
        <div>
          <h2 className="font-serif text-2xl text-[#1D2023]">My @paytrizz.com Mailboxes</h2>
          <p className="text-xs text-[#5A6068] mt-0.5">
            Create and customize your own lab email addresses (enforces reserved name protection & member quota).
          </p>
        </div>

        <form onSubmit={createMailbox} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5 space-y-1">
            <Label>Address Prefix</Label>
            <div className="flex items-center">
              <Input
                required
                value={localPart}
                onChange={(e) => setLocalPart(e.target.value)}
                placeholder="yourname"
                className="rounded-r-none"
              />
              <span className="h-10 inline-flex items-center rounded-r-lg border border-l-0 border-[#D4D0C5] bg-[#FAFAF7] px-3 font-mono text-xs text-[#5A6068]">
                @paytrizz.com
              </span>
            </div>
          </div>
          <div className="sm:col-span-4 space-y-1">
            <Label>Display Name</Label>
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Your Name" />
          </div>
          <Button type="submit" variant="accent" className="sm:col-span-3">
            <MailPlus className="h-4 w-4" /> Create Mailbox
          </Button>
        </form>

        <div className="divide-y divide-[#E5E2D9] border-t border-[#E5E2D9]">
          {mailboxes.length === 0 ? (
            <p className="py-4 text-sm text-[#5A6068]">No mailboxes yet.</p>
          ) : (
            mailboxes.map((b) => (
              <div key={b.id} className="py-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full shrink-0 border border-black/10"
                      style={{ backgroundColor: b.color || "#FCCF00" }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-[#1D2023]">{b.address}</span>
                        {b.is_default && <Badge variant="accent">Default</Badge>}
                        <Badge variant={b.status === "active" ? "success" : "warning"}>{b.status}</Badge>
                      </div>
                      <div className="text-xs text-[#5A6068]">{b.display_name}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {b.status === "active" ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingBoxId(b.id);
                            setEditDisplayName(b.display_name || "");
                            setEditColor(b.color || "#FCCF00");
                            setEditSig(b.signature_html || "");
                            setEditAutoEnabled(Boolean(b.auto_reply_enabled));
                            setEditAutoSubject(b.auto_reply_subject || "");
                            setEditAutoBody(b.auto_reply_body || "");
                            setEditAutoStart(b.auto_reply_start_at ? b.auto_reply_start_at.slice(0, 16) : "");
                            setEditAutoEnd(b.auto_reply_end_at ? b.auto_reply_end_at.slice(0, 16) : "");
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        {!b.is_default && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => setDefaultMailbox(b.id)}>
                              <Star className="h-3.5 w-3.5" /> Default
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteMailbox(b.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => restoreMailbox(b.id)}>
                        <RotateCcw className="h-3.5 w-3.5" /> Restore
                      </Button>
                    )}
                  </div>
                </div>

                {editingBoxId === b.id && (
                  <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 space-y-3">
                    <div className="space-y-1">
                      <Label>Display Name</Label>
                      <Input value={editDisplayName} onChange={(e) => setEditDisplayName(e.target.value)} className="bg-white" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-[#5A6068] mr-1">Color:</span>
                      {MAILBOX_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setEditColor(c)}
                          style={{ backgroundColor: c }}
                          className={`h-5 w-5 rounded-full border-2 ${editColor === c ? "border-[#1D2023] scale-110" : "border-transparent"}`}
                        />
                      ))}
                    </div>
                    <div className="space-y-1">
                      <Label>Email Signature</Label>
                      <Textarea rows={3} value={editSig} onChange={(e) => setEditSig(e.target.value)} className="bg-white" />
                    </div>
                    <div className="rounded-lg border border-[#E5E2D9] bg-white p-3 space-y-2.5">
                      <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#1D2023]">
                        <span>Out of Office / Auto-Responder</span>
                        <input
                          type="checkbox"
                          checked={editAutoEnabled}
                          onChange={(e) => setEditAutoEnabled(e.target.checked)}
                          className="rounded border-[#D4D0C5]"
                        />
                      </label>
                      {editAutoEnabled && (
                        <div className="space-y-2 pt-1">
                          <Input
                            value={editAutoSubject}
                            onChange={(e) => setEditAutoSubject(e.target.value)}
                            placeholder="Auto-reply subject (optional)"
                            className="h-8 text-xs"
                          />
                          <Textarea
                            rows={2}
                            value={editAutoBody}
                            onChange={(e) => setEditAutoBody(e.target.value)}
                            placeholder="I am currently away and will respond when I return."
                            className="text-xs"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <span className="font-mono text-[10px] uppercase text-[#5A6068]">Start (optional)</span>
                              <Input type="datetime-local" value={editAutoStart} onChange={(e) => setEditAutoStart(e.target.value)} className="h-8 text-xs" />
                            </div>
                            <div className="space-y-1">
                              <span className="font-mono text-[10px] uppercase text-[#5A6068]">End (optional)</span>
                              <Input type="datetime-local" value={editAutoEnd} onChange={(e) => setEditAutoEnd(e.target.value)} className="h-8 text-xs" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditingBoxId(null)}>
                        <X className="h-3.5 w-3.5" /> Cancel
                      </Button>
                      <Button type="button" size="sm" variant="accent" onClick={() => saveMailboxEdit(b.id)}>
                        <Check className="h-3.5 w-3.5" /> Save
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Password Update */}
      <form onSubmit={changePassword} className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-4 max-w-xl">
        <h2 className="font-serif text-2xl text-[#1D2023]">Change Password</h2>
        <div className="space-y-1.5"><Label>Current Password</Label><PasswordInput required value={curPw} onChange={(e) => setCurPw(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>New Password (min 10 chars)</Label><PasswordInput required minLength={10} value={newPw} onChange={(e) => setNewPw(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>Confirm New Password</Label><PasswordInput required minLength={10} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} /></div>
        <Button type="submit" variant="default">Update Password</Button>
      </form>

      <TwoFactorCard />

      {/* Active Sessions */}
      <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl text-[#1D2023]">Active Sessions</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await apiFetch("/api/auth/sessions/revoke-others", { method: "POST" });
                toast.success("Other sessions revoked");
                await load();
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Failed to revoke sessions");
              }
            }}
          >
            Revoke Other Sessions
          </Button>
        </div>
        <div className="divide-y divide-[#E5E2D9]">
          {sessions.map((s) => (
            <div key={s.id} className="py-3 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-medium text-[#1D2023] truncate">{s.user_agent || "Browser Session"}</div>
                <div className="font-mono text-[#5A6068]">
                  {s.ip} | {formatDateTime(s.created_at)}
                  {s.expires_at ? ` | Expires: ${formatDateTime(s.expires_at)}` : ""}
                </div>
              </div>
              {s.is_current ? (
                <Badge variant="accent">Current</Badge>
              ) : (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    try {
                      await apiFetch(`/api/auth/sessions/${s.id}`, { method: "DELETE" });
                      toast.success("Session revoked");
                      await load();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Failed to revoke session");
                    }
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-600" />
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>

      <MailPolicyDialog open={policyOpen} loading={policyLoading} onAccept={acceptPolicy} />
    </div>
  );
}
