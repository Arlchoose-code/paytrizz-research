"use client";

import React, { useEffect, useRef, useState } from "react";
import { Paperclip, Send, Clock, X, Reply, ReplyAll, Forward } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { MailAttachment, Mailbox, MailMessage } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { CannedRepliesMenu } from "@/components/shared/CannedRepliesMenu";
import {
  buildQuotedHtml,
  buildQuotedText,
  buildReferencesHeader,
  buildReplySubject,
  formatBytes,
  parseAddresses,
} from "./mailUtils";

export type ReplyMode = "reply" | "reply_all" | "forward";

interface InlineReplyBoxProps {
  mode: ReplyMode;
  target: MailMessage;
  mailboxes: Mailbox[];
  defaultMailboxId: number;
  isAdmin?: boolean;
  onCancel: () => void;
  onSent: () => void;
}

export function InlineReplyBox({
  mode,
  target,
  mailboxes,
  defaultMailboxId,
  isAdmin = false,
  onCancel,
  onSent,
}: InlineReplyBoxProps) {
  const activeBox = mailboxes.find((b) => b.id === defaultMailboxId) || mailboxes[0];
  const ownAddr = (activeBox?.address || "").toLowerCase();

  const [mailboxId, setMailboxId] = useState(activeBox?.id || target.mailbox_id);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [showQuoted, setShowQuoted] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [showSchedule, setShowSchedule] = useState(false);
  const [attachments, setAttachments] = useState<MailAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMailboxId(activeBox?.id || target.mailbox_id);
    setSubject(buildReplySubject(target.subject, mode));
    setAttachments(mode === "forward" && target.attachments ? [...target.attachments] : []);
    setScheduledAt("");
    setShowSchedule(false);
    setShowQuoted(mode === "forward");

    const sig = activeBox?.signature_html?.trim()
      ? `<p><br></p><div class="mail-signature">${activeBox.signature_html}</div>`
      : "";
    setBodyHtml(sig);

    if (mode === "forward") {
      setTo("");
      setCc("");
      setBcc("");
      setShowCc(false);
      setShowBcc(false);
      return;
    }

    const fromAddr = (target.from_address || "").toLowerCase();
    const toList = new Set<string>();
    const replyToAddrs = (target.reply_to_json || [])
      .map((a) => (a.address || "").toLowerCase())
      .filter((a) => a && a !== ownAddr);

    if (replyToAddrs.length > 0) {
      replyToAddrs.forEach((a) => toList.add(a));
    } else if (fromAddr && fromAddr !== ownAddr) {
      toList.add(fromAddr);
    } else if (target.to_json && target.to_json.length > 0) {
      // Replying to our own sent email: reply to original recipients
      target.to_json.forEach((a) => {
        if (a.address && a.address.toLowerCase() !== ownAddr) toList.add(a.address.toLowerCase());
      });
    }

    if (mode === "reply_all") {
      const ccSet = new Set<string>();
      (target.to_json || []).forEach((a) => {
        const addr = (a.address || "").toLowerCase();
        if (addr && addr !== ownAddr && !toList.has(addr)) ccSet.add(addr);
      });
      (target.cc_json || []).forEach((a) => {
        const addr = (a.address || "").toLowerCase();
        if (addr && addr !== ownAddr && !toList.has(addr)) ccSet.add(addr);
      });
      setTo(Array.from(toList).join(", "));
      const ccStr = Array.from(ccSet).join(", ");
      setCc(ccStr);
      setShowCc(Boolean(ccStr));
    } else {
      setTo(Array.from(toList).join(", "));
      setCc("");
      setShowCc(false);
    }
    setBcc("");
    setShowBcc(false);
  }, [mode, target, activeBox?.id, activeBox?.signature_html, ownAddr]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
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
        if (res.data?.id) setAttachments((prev) => [...prev, res.data!]);
      }
      toast.success("Attachment added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const toList = parseAddresses(to);
    const ccList = parseAddresses(cc);
    const bccList = parseAddresses(bcc);
    if (toList.length === 0 && ccList.length === 0 && bccList.length === 0) {
      toast.error("Please enter at least one valid recipient");
      return;
    }

    setSending(true);
    try {
      const quotedHtml = buildQuotedHtml(target, mode);
      const finalHtml = `${bodyHtml}${quotedHtml}`;
      const plain = bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      const finalText = `${plain}${buildQuotedText(target, mode)}`;

      const res = await apiFetch<MailMessage>("/api/mail/messages", {
        method: "POST",
        body: JSON.stringify({
          mailbox_id: mailboxId,
          to: toList,
          cc: ccList,
          bcc: bccList,
          subject: subject.trim(),
          body_text: finalText,
          body_html: finalHtml,
          in_reply_to: mode === "forward" ? null : target.rfc_message_id || null,
          references_hdr: mode === "forward" ? null : buildReferencesHeader(target) || null,
          attachment_ids: attachments.map((a) => a.id),
          save_as_draft: false,
          scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        }),
      });

      const savedId = res.data?.id;
      if (scheduledAt) {
        toast.success("Scheduled reply queued");
      } else {
        toast.success(mode === "forward" ? "Forwarding email..." : "Sending reply...", {
          duration: 8000,
          action: savedId
            ? {
                label: "Undo",
                onClick: async () => {
                  try {
                    await apiFetch(`/api/mail/messages/${savedId}/undo`, { method: "POST" });
                    toast.info("Send canceled and moved to Drafts");
                    onSent();
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not undo send");
                  }
                },
              }
            : undefined,
        });
      }
      onSent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send");
    } finally {
      setSending(false);
    }
  };

  const Icon = mode === "forward" ? Forward : mode === "reply_all" ? ReplyAll : Reply;
  const label = mode === "forward" ? "Forward" : mode === "reply_all" ? "Reply All" : "Reply";

  return (
    <form
      onSubmit={handleSend}
      className="mt-4 rounded-2xl border border-[#D4D0C5] bg-white p-4 shadow-sm space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2D9] pb-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[#1D2023]">
          <Icon className="h-3.5 w-3.5" />
          <span>{label}</span>
          <span className="text-[#8A8F98]">as</span>
          <select
            value={mailboxId}
            onChange={(e) => setMailboxId(Number(e.target.value))}
            className="rounded border border-[#D4D0C5] bg-[#FAFAF7] px-2 py-0.5 font-mono text-[11px]"
          >
            {mailboxes.map((b) => (
              <option key={b.id} value={b.id}>
                {b.address}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded p-1 text-[#8A8F98] hover:text-[#1D2023]"
          aria-label="Discard reply"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="w-10 text-[11px] font-mono uppercase text-[#8A8F98]">To</span>
          <Input
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="recipient@example.com"
            className="h-8 text-xs"
          />
          <div className="flex gap-1.5 text-[11px] text-[#5A6068] shrink-0">
            {!showCc && (
              <button type="button" onClick={() => setShowCc(true)} className="hover:text-[#1D2023]">
                Cc
              </button>
            )}
            {!showBcc && (
              <button type="button" onClick={() => setShowBcc(true)} className="hover:text-[#1D2023]">
                Bcc
              </button>
            )}
          </div>
        </div>
        {showCc && (
          <div className="flex items-center gap-2">
            <span className="w-10 text-[11px] font-mono uppercase text-[#8A8F98]">Cc</span>
            <Input value={cc} onChange={(e) => setCc(e.target.value)} placeholder="cc@example.com" className="h-8 text-xs" />
          </div>
        )}
        {showBcc && (
          <div className="flex items-center gap-2">
            <span className="w-10 text-[11px] font-mono uppercase text-[#8A8F98]">Bcc</span>
            <Input value={bcc} onChange={(e) => setBcc(e.target.value)} placeholder="bcc@example.com" className="h-8 text-xs" />
          </div>
        )}
        {mode === "forward" && (
          <div className="flex items-center gap-2">
            <span className="w-10 text-[11px] font-mono uppercase text-[#8A8F98]">Subj</span>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} className="h-8 text-xs" />
          </div>
        )}
      </div>

      <RichTextEditor
        value={bodyHtml}
        onChange={setBodyHtml}
        placeholder={`Write your ${label.toLowerCase()}...`}
        minHeight={150}
      />

      <div>
        <button
          type="button"
          onClick={() => setShowQuoted((v) => !v)}
          className="rounded border border-[#D4D0C5] bg-[#FAFAF7] px-2 py-0.5 text-[11px] text-[#5A6068] hover:text-[#1D2023]"
        >
          {showQuoted ? "Hide quoted message" : "••• Show quoted message"}
        </button>
        {showQuoted && (
          <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 text-xs text-[#5A6068] whitespace-pre-wrap">
            {buildQuotedText(target, mode).trim()}
          </div>
        )}
      </div>

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-2.5 py-1 text-xs"
            >
              <Paperclip className="h-3 w-3 text-[#5A6068]" />
              <span className="max-w-[160px] truncate">{att.original_name}</span>
              <span className="font-mono text-[10px] text-[#8A8F98]">{formatBytes(att.size_bytes)}</span>
              <button type="button" onClick={() => removeAttachment(att.id)} className="text-[#8A8F98] hover:text-red-600">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {showSchedule && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-2.5">
          <Clock className="h-3.5 w-3.5 text-[#5A6068]" />
          <span className="text-xs text-[#5A6068]">Send at:</span>
          <Input
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            className="h-8 w-auto bg-white text-xs"
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          <input ref={fileRef} type="file" multiple className="hidden" onChange={handleUpload} />
          <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
            <Paperclip className="h-3.5 w-3.5" /> {uploading ? "Uploading..." : "Attach"}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setShowSchedule((v) => !v)}>
            <Clock className="h-3.5 w-3.5" /> Schedule
          </Button>
          <CannedRepliesMenu
            isAdmin={isAdmin}
            onInsert={(tpl) => {
              setBodyHtml((prev) => `${tpl.body_html || `<p>${tpl.body_text}</p>`}${prev ? `<br>${prev}` : ""}`);
            }}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" variant="accent" disabled={sending || uploading}>
            <Send className="h-3.5 w-3.5" /> {sending ? "Sending..." : scheduledAt ? "Schedule" : "Send"}
          </Button>
        </div>
      </div>
    </form>
  );
}
