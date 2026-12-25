"use client";

import React, { useState } from "react";
import { Pencil, RotateCcw, Star, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { Mailbox } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MAILBOX_COLORS } from "./mailUtils";

interface ManageMailboxesDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  active: Mailbox[];
  deleted: Mailbox[];
  isAdmin: boolean;
  onRefresh: () => void;
}

export function ManageMailboxesDialog({
  open,
  onOpenChange,
  active,
  deleted,
  isAdmin,
  onRefresh,
}: ManageMailboxesDialogProps) {
  const [localPart, setLocalPart] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [color, setColor] = useState("#FCCF00");
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editColor, setEditColor] = useState("#FCCF00");
  const [editSignature, setEditSignature] = useState("");
  const [editAutoEnabled, setEditAutoEnabled] = useState(false);
  const [editAutoSubject, setEditAutoSubject] = useState("");
  const [editAutoBody, setEditAutoBody] = useState("");
  const [editAutoStart, setEditAutoStart] = useState("");
  const [editAutoEnd, setEditAutoEnd] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch("/api/mail/mailboxes", {
        method: "POST",
        body: JSON.stringify({
          local_part: localPart.trim().toLowerCase(),
          display_name: displayName.trim(),
          color,
        }),
      });
      toast.success("Mailbox created");
      setLocalPart("");
      setDisplayName("");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create mailbox");
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (b: Mailbox) => {
    setEditingId(b.id);
    setEditDisplayName(b.display_name || "");
    setEditColor(b.color || "#FCCF00");
    setEditSignature(b.signature_html || "");
    setEditAutoEnabled(Boolean(b.auto_reply_enabled));
    setEditAutoSubject(b.auto_reply_subject || "");
    setEditAutoBody(b.auto_reply_body || "");
    setEditAutoStart(b.auto_reply_start_at ? b.auto_reply_start_at.slice(0, 16) : "");
    setEditAutoEnd(b.auto_reply_end_at ? b.auto_reply_end_at.slice(0, 16) : "");
  };

  const saveEdit = async (id: number) => {
    setSavingEdit(true);
    try {
      await apiFetch(`/api/mail/mailboxes/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          display_name: editDisplayName.trim(),
          color: editColor,
          signature_html: editSignature,
          auto_reply_enabled: editAutoEnabled,
          auto_reply_subject: editAutoSubject.trim(),
          auto_reply_body: editAutoBody.trim(),
          auto_reply_start_at: editAutoStart || "",
          auto_reply_end_at: editAutoEnd || "",
        }),
      });
      toast.success("Mailbox updated");
      setEditingId(null);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update mailbox");
    } finally {
      setSavingEdit(false);
    }
  };

  const setDefault = async (id: number) => {
    try {
      await apiFetch(`/api/mail/mailboxes/${id}`, {
        method: "PUT",
        body: JSON.stringify({ is_default: true }),
      });
      toast.success("Default mailbox updated");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to set default mailbox");
    }
  };

  const remove = async (id: number) => {
    try {
      await apiFetch(`/api/mail/mailboxes/${id}`, { method: "DELETE" });
      toast.success("Mailbox moved to quarantine (recoverable during retention window)");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove mailbox");
    }
  };

  const restore = async (id: number) => {
    try {
      await apiFetch(`/api/mail/mailboxes/${id}/restore`, { method: "POST" });
      toast.success("Mailbox restored");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to restore mailbox");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Manage Mailboxes</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
              Create New Mailbox
            </span>
            <Badge variant="soft">{isAdmin ? "Company Mailbox" : "Member Mailbox"}</Badge>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Address Prefix *</Label>
              <div className="flex items-center">
                <Input
                  required
                  value={localPart}
                  onChange={(e) => setLocalPart(e.target.value)}
                  placeholder="research"
                  className="rounded-r-none bg-white"
                />
                <span className="inline-flex h-10 items-center rounded-r-md border border-l-0 border-[#D4D0C5] bg-[#F1EFE9] px-3 font-mono text-xs text-[#5A6068]">
                  @paytrizz.com
                </span>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Display Name *</Label>
              <Input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="PayTrizz Research Team"
                className="bg-white"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#5A6068] mr-1">Color:</span>
              {MAILBOX_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`h-5 w-5 rounded-full border-2 ${
                    color === c ? "border-[#1D2023] scale-110" : "border-transparent"
                  }`}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
            <Button type="submit" variant="accent" size="sm" disabled={creating}>
              {creating ? "Creating..." : "Create Mailbox"}
            </Button>
          </div>
        </form>

        <div className="space-y-2.5 pt-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            Active Mailboxes ({active.length})
          </div>
          {active.map((b) => (
            <div
              key={b.id}
              className="rounded-xl border border-[#E5E2D9] bg-white p-3 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-3 w-3 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: b.color || "#FCCF00" }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-[#1D2023] truncate">{b.display_name}</span>
                      {b.is_default && <Badge variant="accent">Default</Badge>}
                    </div>
                    <div className="font-mono text-xs text-[#5A6068] truncate">{b.address}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button type="button" size="sm" variant="outline" onClick={() => startEdit(b)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                  {!b.is_default && (
                    <Button type="button" size="sm" variant="outline" onClick={() => setDefault(b.id)}>
                      <Star className="h-3.5 w-3.5" /> Default
                    </Button>
                  )}
                  {!b.is_default && (
                    <Button type="button" size="sm" variant="destructive" onClick={() => remove(b.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              {editingId === b.id && (
                <div className="space-y-3 border-t border-[#E5E2D9] pt-3">
                  <div className="space-y-1">
                    <Label>Display Name</Label>
                    <Input
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[#5A6068] mr-1">Badge Color:</span>
                    {MAILBOX_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditColor(c)}
                        style={{ backgroundColor: c }}
                        className={`h-5 w-5 rounded-full border-2 ${
                          editColor === c ? "border-[#1D2023] scale-110" : "border-transparent"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="space-y-1">
                    <Label>Email Signature (HTML or plain text)</Label>
                    <Textarea
                      rows={3}
                      value={editSignature}
                      onChange={(e) => setEditSignature(e.target.value)}
                      placeholder="Best regards,&#10;Your Name | PayTrizz Research"
                    />
                    <p className="text-[11px] text-[#8A8F98]">
                      Automatically inserted when composing or replying from this mailbox.
                    </p>
                  </div>
                  <div className="space-y-2.5 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3">
                    <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#1D2023] cursor-pointer">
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
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <Label className="text-[11px]">Start (Optional)</Label>
                            <Input type="datetime-local" value={editAutoStart} onChange={(e) => setEditAutoStart(e.target.value)} className="h-8 bg-white text-xs" />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px]">End (Optional)</Label>
                            <Input type="datetime-local" value={editAutoEnd} onChange={(e) => setEditAutoEnd(e.target.value)} className="h-8 bg-white text-xs" />
                          </div>
                        </div>
                        <Input
                          value={editAutoSubject}
                          onChange={(e) => setEditAutoSubject(e.target.value)}
                          placeholder="Auto-Reply Subject (optional)"
                          className="h-8 bg-white text-xs"
                        />
                        <Textarea
                          rows={2}
                          value={editAutoBody}
                          onChange={(e) => setEditAutoBody(e.target.value)}
                          placeholder="I am currently away and will reply as soon as I return..."
                          className="bg-white text-xs"
                        />
                        <p className="text-[10px] text-[#8A8F98]">
                          Automatically skips spam, noreply senders, mailing lists, and sends at most 1 reply per sender every 24h.
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      <X className="h-3.5 w-3.5" /> Cancel
                    </Button>
                    <Button type="button" size="sm" variant="accent" disabled={savingEdit} onClick={() => saveEdit(b.id)}>
                      <Check className="h-3.5 w-3.5" /> {savingEdit ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {deleted.length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="font-mono text-[11px] uppercase tracking-wider text-amber-700">
              Quarantined / Recoverable ({deleted.length})
            </div>
            {deleted.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3"
              >
                <div>
                  <div className="font-mono text-xs text-amber-900 font-medium">{b.address}</div>
                  {b.purge_after && (
                    <div className="text-[11px] text-amber-700">
                      Purges after {new Date(b.purge_after).toLocaleDateString()}
                    </div>
                  )}
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => restore(b.id)}>
                  <RotateCcw className="h-3.5 w-3.5" /> Restore
                </Button>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
