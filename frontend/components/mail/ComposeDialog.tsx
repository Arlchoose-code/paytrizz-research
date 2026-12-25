"use client";

import React, { useEffect, useRef, useState } from "react";
import { Paperclip, Send, Clock, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { Mailbox, MailAttachment, MailMessage } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/card";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { CannedRepliesMenu } from "@/components/shared/CannedRepliesMenu";
import {
  formatAddresses,
  formatBytes,
  parseAddresses,
} from "./mailUtils";

interface ComposeDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  mailboxes: Mailbox[];
  defaultMailboxId?: number;
  draft?: MailMessage | null;
  isAdmin?: boolean;
  onSent: (queuedId?: number) => void;
}

export function ComposeDialog({
  open,
  onOpenChange,
  mailboxes,
  defaultMailboxId,
  draft,
  isAdmin = false,
  onSent,
}: ComposeDialogProps) {
  const [mailboxId, setMailboxId] = useState<number>(defaultMailboxId || mailboxes[0]?.id || 0);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [showSchedule, setShowSchedule] = useState(false);
  const [attachments, setAttachments] = useState<MailAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [draftId, setDraftId] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const initialSigRef = useRef("");

  useEffect(() => {
    if (!open) return;
    if (draft) {
      setDraftId(draft.id);
      setMailboxId(draft.mailbox_id);
      setTo(formatAddresses(draft.to_json));
      const ccStr = formatAddresses(draft.cc_json);
      const bccStr = formatAddresses(draft.bcc_json);
      setCc(ccStr);
      setBcc(bccStr);
      setShowCc(Boolean(ccStr));
      setShowBcc(Boolean(bccStr));
      setSubject(draft.subject === "(no subject)" ? "" : draft.subject || "");
      setBodyHtml(draft.body_html || draft.body_text || "");
      setAttachments(draft.attachments || []);
      setScheduledAt("");
      setShowSchedule(false);
    } else {
      const boxId = defaultMailboxId || mailboxes[0]?.id || 0;
      const box = mailboxes.find((b) => b.id === boxId);
      setDraftId(null);
      setMailboxId(boxId);
      setTo("");
      setCc("");
      setBcc("");
      setShowCc(false);
      setShowBcc(false);
      setSubject("");
      const sig = box?.signature_html?.trim()
        ? `<p><br></p><div class="mail-signature">${box.signature_html}</div>`
        : "";
      initialSigRef.current = sig.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      setBodyHtml(sig);
      setAttachments([]);
      setScheduledAt("");
      setShowSchedule(false);
    }
  }, [open, draft, defaultMailboxId, mailboxes]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        if (mailboxId) fd.append("mailbox_id", String(mailboxId));
        const res = await apiFetch<MailAttachment>("/api/mail/attachments", {
          method: "POST",
          body: fd,
        });
        if (res.data?.id) {
          setAttachments((prev) => [...prev, res.data!]);
        }
      }
      toast.success(files.length === 1 ? "Attachment added" : `${files.length} attachments added`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Attachment upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeAttachment = async (attId: number) => {
    try {
      await apiFetch(`/api/mail/attachments/${attId}`, { method: "DELETE" });
      setAttachments((prev) => prev.filter((a) => a.id !== attId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove attachment");
    }
  };

  const submitPayload = async (saveAsDraft: boolean) => {
    const toList = parseAddresses(to);
    const ccList = parseAddresses(cc);
    const bccList = parseAddresses(bcc);

    if (!mailboxId) {
      toast.error("Please select a sender mailbox");
      return false;
    }
    if (!saveAsDraft && toList.length === 0 && ccList.length === 0 && bccList.length === 0) {
      toast.error("Add at least one valid recipient (To, Cc, or Bcc)");
      return false;
    }

    const plainText = bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const payload = {
      mailbox_id: mailboxId,
      to: toList,
      cc: ccList,
      bcc: bccList,
      subject: subject.trim(),
      body_text: plainText,
      body_html: bodyHtml,
      attachment_ids: attachments.map((a) => a.id),
      save_as_draft: saveAsDraft,
      scheduled_at: !saveAsDraft && scheduledAt ? new Date(scheduledAt).toISOString() : null,
    };

    const url = draftId ? `/api/mail/messages/${draftId}` : "/api/mail/messages";
    const method = draftId ? "PUT" : "POST";
    const res = await apiFetch<MailMessage>(url, {
      method,
      body: JSON.stringify(payload),
    });
    if (res.data?.id && saveAsDraft) {
      setDraftId(res.data.id);
    }
    return res.data;
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const saved = await submitPayload(false);
      if (!saved) return;
      if (scheduledAt) {
        toast.success("Email scheduled");
      } else {
        toast.success("Sending email...", {
          duration: 8000,
          action: {
            label: "Undo",
            onClick: async () => {
              try {
                await apiFetch(`/api/mail/messages/${saved.id}/undo`, { method: "POST" });
                toast.info("Send canceled and moved back to Drafts");
                onSent();
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Could not undo send");
              }
            },
          },
        });
      }
      onOpenChange(false);
      onSent(saved.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send email");
    } finally {
      setSending(false);
    }
  };

  const handleSaveDraft = async () => {
    setSending(true);
    try {
      const saved = await submitPayload(true);
      if (!saved) return;
      toast.success("Draft saved");
      onOpenChange(false);
      onSent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save draft");
    } finally {
      setSending(false);
    }
  };

  const handleDiscard = async () => {
    if (draftId) {
      try {
        await apiFetch(`/api/mail/messages/${draftId}`, { method: "DELETE" });
        toast.success("Draft discarded");
        onSent();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to discard draft");
      }
    }
    onOpenChange(false);
  };

  const handleClose = async (nextOpen: boolean) => {
    if (!nextOpen && !sending) {
      const plain = bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const bodyModified = Boolean(plain) && (draftId ? true : plain !== initialSigRef.current);
      const hasContent =
        Boolean(to.trim() || cc.trim() || bcc.trim() || subject.trim()) ||
        attachments.length > 0 ||
        bodyModified;
      if (hasContent && (draftId || !draft)) {
        try {
          await submitPayload(true);
          toast.info("Draft saved");
          onSent();
        } catch {
          // silently close if save fails
        }
      }
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{draftId ? "Edit Draft" : "New Message"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSend} className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs text-[#5A6068]">From</Label>
            <select
              value={mailboxId}
              onChange={(e) => setMailboxId(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-[#D4D0C5] bg-white px-3 text-sm"
            >
              {mailboxes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.display_name} &lt;{b.address}&gt;
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-[#5A6068]">To</Label>
              <div className="flex gap-2 text-[11px] font-medium text-[#5A6068]">
                {!showCc && (
                  <button type="button" onClick={() => setShowCc(true)} className="hover:text-[#1D2023]">
                    + Cc
                  </button>
                )}
                {!showBcc && (
                  <button type="button" onClick={() => setShowBcc(true)} className="hover:text-[#1D2023]">
                    + Bcc
                  </button>
                )}
              </div>
            </div>
            <Input
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="recipient@example.com, another@paytrizz.com"
            />
          </div>

          {showCc && (
            <div className="space-y-1">
              <Label className="text-xs text-[#5A6068]">Cc</Label>
              <Input
                value={cc}
                onChange={(e) => setCc(e.target.value)}
                placeholder="cc@example.com"
              />
            </div>
          )}

          {showBcc && (
            <div className="space-y-1">
              <Label className="text-xs text-[#5A6068]">Bcc</Label>
              <Input
                value={bcc}
                onChange={(e) => setBcc(e.target.value)}
                placeholder="bcc@example.com"
              />
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-xs text-[#5A6068]">Subject</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
            />
          </div>

          <RichTextEditor
            value={bodyHtml}
            onChange={setBodyHtml}
            placeholder="Write your email..."
            minHeight={220}
          />

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-2.5 py-1.5 text-xs"
                >
                  <Paperclip className="h-3.5 w-3.5 text-[#5A6068]" />
                  <span className="max-w-[180px] truncate text-[#1D2023]">{att.original_name}</span>
                  <span className="font-mono text-[10px] text-[#8A8F98]">{formatBytes(att.size_bytes)}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    className="text-[#8A8F98] hover:text-red-600"
                    aria-label={`Remove ${att.original_name}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {showSchedule && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3">
              <Clock className="h-4 w-4 text-[#5A6068]" />
              <Label className="text-xs">Schedule Send:</Label>
              <Input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-auto h-8 bg-white"
              />
              {scheduledAt && (
                <button
                  type="button"
                  onClick={() => setScheduledAt("")}
                  className="text-xs text-[#5A6068] hover:text-[#1D2023]"
                >
                  Clear
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E2D9] pt-3">
            <div className="flex items-center gap-1.5">
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <Paperclip className="h-3.5 w-3.5" />
                {uploading ? "Uploading..." : "Attach File"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowSchedule((v) => !v)}
              >
                <Clock className="h-3.5 w-3.5" /> Schedule
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleSaveDraft}
                disabled={sending}
              >
                Save Draft
              </Button>
              <CannedRepliesMenu
                isAdmin={isAdmin}
                onInsert={(tpl) => {
                  if (tpl.subject && !subject.trim()) setSubject(tpl.subject);
                  setBodyHtml((prev) => `${tpl.body_html || `<p>${tpl.body_text}</p>`}${prev ? `<br>${prev}` : ""}`);
                }}
              />
            </div>
            <div className="flex items-center gap-2">
              {draftId && (
                <Button type="button" variant="ghost" size="sm" onClick={handleDiscard} className="text-red-600 hover:bg-red-50">
                  <Trash2 className="h-3.5 w-3.5" /> Discard
                </Button>
              )}
              <Button type="submit" variant="accent" disabled={sending || uploading}>
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : scheduledAt ? "Schedule Send" : "Send"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
