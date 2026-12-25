"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Archive,
  AlertOctagon,
  Trash2,
  MailOpen,
  Star,
  Clock,
  Tag as TagIcon,
  Reply,
  ReplyAll,
  Forward,
  Paperclip,
  Download,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Undo2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { Mailbox, MailLabel, MailMessage } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { buildSandboxedEmailSrcDoc } from "@/lib/utils/sanitize";
import {
  formatAddresses,
  formatBytes,
  formatMailDate,
} from "./mailUtils";
import { InlineReplyBox, type ReplyMode } from "./InlineReplyBox";

interface ThreadViewerProps {
  message: MailMessage;
  mailboxes: Mailbox[];
  labels: MailLabel[];
  folder: string;
  isAdmin?: boolean;
  onBackMobile: () => void;
  onRefresh: (clearActive?: boolean) => void;
}

export function ThreadViewer({
  message,
  mailboxes,
  labels,
  folder,
  isAdmin = false,
  onBackMobile,
  onRefresh,
}: ThreadViewerProps) {
  const thread =
    message.thread_messages && message.thread_messages.length > 0
      ? message.thread_messages
      : [message];
  const latestMsg = thread[thread.length - 1];

  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set([latestMsg.id]));
  const [loadImages, setLoadImages] = useState(false);
  const [replyMode, setReplyMode] = useState<ReplyMode | null>(null);
  const [replyTarget, setReplyTarget] = useState<MailMessage>(latestMsg);
  const [showSnoozeMenu, setShowSnoozeMenu] = useState(false);
  const [customSnooze, setCustomSnooze] = useState("");
  const [showLabelMenu, setShowLabelMenu] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setExpandedIds(new Set([latestMsg.id]));
    setReplyMode(null);
    setReplyTarget(latestMsg);
    setLoadImages(false);
    setShowSnoozeMenu(false);
    setShowLabelMenu(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message.id, latestMsg.id]);

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleMove = async (targetFolder: string, successLabel: string) => {
    try {
      await apiFetch(`/api/mail/messages/${message.id}/move`, {
        method: "PUT",
        body: JSON.stringify({ folder: targetFolder }),
      });
      toast.success(successLabel);
      onRefresh(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to move message");
    }
  };

  const handlePermanentDelete = async () => {
    try {
      await apiFetch(`/api/mail/messages/${message.id}`, { method: "DELETE" });
      toast.success("Message permanently deleted");
      onRefresh(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete message");
    }
  };

  const handleStar = async () => {
    try {
      await apiFetch(`/api/mail/messages/${message.id}/star`, {
        method: "PUT",
        body: JSON.stringify({ is_starred: !message.is_starred }),
      });
      onRefresh(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update star");
    }
  };

  const handleMarkUnread = async () => {
    try {
      await apiFetch(`/api/mail/messages/${message.id}/read`, {
        method: "PUT",
        body: JSON.stringify({ is_read: false }),
      });
      toast.success("Marked as unread");
      onRefresh(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark unread");
    }
  };

  const handleSnooze = async (iso: string | null, label: string) => {
    try {
      await apiFetch(`/api/mail/messages/${message.id}/snooze`, {
        method: "PUT",
        body: JSON.stringify({ until: iso }),
      });
      setShowSnoozeMenu(false);
      toast.success(label);
      onRefresh(iso !== null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Snooze failed");
    }
  };

  const toggleLabel = async (labelId: number) => {
    const current = (message.labels || []).map((l) => l.id);
    const next = current.includes(labelId)
      ? current.filter((id) => id !== labelId)
      : [...current, labelId];
    try {
      await apiFetch(`/api/mail/messages/${message.id}/labels`, {
        method: "PUT",
        body: JSON.stringify({ label_ids: next }),
      });
      onRefresh(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update labels");
    }
  };

  const handleUndoSend = async (id: number) => {
    try {
      await apiFetch(`/api/mail/messages/${id}/undo`, { method: "POST" });
      toast.success("Send canceled and moved back to Drafts");
      onRefresh(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not undo send");
    }
  };

  const laterToday = () => {
    const d = new Date(Date.now() + 3 * 3600 * 1000);
    return d.toISOString();
  };
  const tomorrowMorning = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d.toISOString();
  };
  const nextWeek = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    d.setHours(9, 0, 0, 0);
    return d.toISOString();
  };

  const openReply = (mode: ReplyMode, target: MailMessage) => {
    setReplyTarget(target);
    setReplyMode(mode);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        Boolean(target?.isContentEditable) ||
        Boolean(target?.closest(".ProseMirror"));
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditable) return;

      if (e.key === "r" && !replyMode) {
        e.preventDefault();
        setReplyTarget(latestMsg);
        setReplyMode("reply");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [latestMsg, replyMode]);

  const activeLabelIds = new Set((message.labels || []).map((l) => l.id));
  const inTrashOrSpam = folder === "trash" || folder === "spam" || message.folder === "trash" || message.folder === "spam";
  const inArchive = message.folder === "archive";

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Top Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2D9] px-4 py-2.5 bg-[#FAFAF7]">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onBackMobile}
            className="lg:hidden rounded-lg p-1.5 text-[#1D2023] hover:bg-[#EFECE4] mr-1"
            aria-label="Back to list"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          {inTrashOrSpam || inArchive ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => handleMove("inbox", "Moved to Inbox")}
              title="Move to Inbox"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Inbox
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => handleMove("archive", "Archived")}
              title="Archive"
            >
              <Archive className="h-4 w-4" />
            </Button>
          )}

          {message.folder !== "spam" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => handleMove("spam", "Reported as spam")}
              title="Report spam"
            >
              <AlertOctagon className="h-4 w-4" />
            </Button>
          )}

          {message.folder === "trash" || message.folder === "drafts" ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-red-600 hover:bg-red-50"
              onClick={() => setConfirmDeleteOpen(true)}
              title="Delete permanently"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => handleMove("trash", "Moved to Trash")}
              title="Move to Trash"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleMarkUnread}
            title="Mark as unread"
          >
            <MailOpen className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleStar}
            title={message.is_starred ? "Remove star" : "Star message"}
          >
            <Star
              className={`h-4 w-4 ${
                message.is_starred ? "fill-[#FCCF00] text-[#D4A700]" : "text-[#5A6068]"
              }`}
            />
          </Button>

          {/* Snooze Menu */}
          <div className="relative">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowSnoozeMenu((v) => !v);
                setShowLabelMenu(false);
              }}
              title="Snooze"
            >
              <Clock className="h-4 w-4" />
            </Button>
            {showSnoozeMenu && (
              <div className="absolute left-0 top-9 z-30 w-60 rounded-xl border border-[#D4D0C5] bg-white p-2 shadow-lg space-y-1">
                <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#8A8F98]">
                  Snooze until
                </div>
                <button
                  type="button"
                  onClick={() => handleSnooze(laterToday(), "Snoozed for 3 hours")}
                  className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[#F7F6F2]"
                >
                  Later today (+3h)
                </button>
                <button
                  type="button"
                  onClick={() => handleSnooze(tomorrowMorning(), "Snoozed until tomorrow 9 AM")}
                  className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[#F7F6F2]"
                >
                  Tomorrow, 9:00 AM
                </button>
                <button
                  type="button"
                  onClick={() => handleSnooze(nextWeek(), "Snoozed until next week")}
                  className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[#F7F6F2]"
                >
                  Next week
                </button>
                <div className="border-t border-[#E5E2D9] pt-2 px-1 space-y-1.5">
                  <Input
                    type="datetime-local"
                    value={customSnooze}
                    onChange={(e) => setCustomSnooze(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="accent"
                    className="w-full h-7 text-xs"
                    disabled={!customSnooze}
                    onClick={() => handleSnooze(new Date(customSnooze).toISOString(), "Snooze set")}
                  >
                    Set Custom Time
                  </Button>
                </div>
                {message.snoozed_until && (
                  <button
                    type="button"
                    onClick={() => handleSnooze(null, "Snooze cleared")}
                    className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50"
                  >
                    Clear snooze
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Labels Menu */}
          <div className="relative">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setShowLabelMenu((v) => !v);
                setShowSnoozeMenu(false);
              }}
              title="Labels"
            >
              <TagIcon className="h-4 w-4" />
            </Button>
            {showLabelMenu && (
              <div className="absolute left-0 top-9 z-30 w-52 rounded-xl border border-[#D4D0C5] bg-white p-2 shadow-lg space-y-1">
                <div className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#8A8F98]">
                  Assign Labels
                </div>
                {labels.length === 0 ? (
                  <div className="px-2 py-2 text-xs text-[#8A8F98]">No labels yet</div>
                ) : (
                  labels.map((lbl) => (
                    <label
                      key={lbl.id}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-[#F7F6F2] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={activeLabelIds.has(lbl.id)}
                        onChange={() => toggleLabel(lbl.id)}
                        className="rounded border-[#D4D0C5]"
                      />
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: lbl.color || "#FCCF00" }}
                      />
                      <span className="truncate">{lbl.name}</span>
                    </label>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLoadImages((v) => !v)}
          className="inline-flex items-center gap-1 rounded-md border border-[#E5E2D9] bg-white px-2 py-1 text-[11px] text-[#5A6068] hover:text-[#1D2023]"
        >
          <ImageIcon className="h-3 w-3" />
          {loadImages ? "Hide remote images" : "Load images"}
        </button>
      </div>

      {/* Scrollable Thread Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
        {/* Subject & Labels Header */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-serif text-xl sm:text-2xl text-[#1D2023] leading-snug">
              {message.subject || "(no subject)"}
            </h2>
            {thread.length > 1 && (
              <Badge variant="soft">{thread.length} messages</Badge>
            )}
          </div>
          {(message.labels || []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(message.labels || []).map((lbl) => (
                <span
                  key={lbl.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E2D9] bg-[#FAFAF7] px-2.5 py-0.5 text-[11px] text-[#1D2023]"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: lbl.color || "#FCCF00" }}
                  />
                  {lbl.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Stacked Thread Messages */}
        <div className="space-y-3">
          {thread.map((msg) => {
            const isExpanded = expandedIds.has(msg.id);
            const senderLabel = msg.from_name || msg.from_address;
            const dateStr = formatMailDate(msg.sent_at || msg.received_at || msg.sort_at, !isExpanded);
            const initials = (senderLabel || "?").charAt(0).toUpperCase();

            return (
              <div
                key={msg.id}
                className="rounded-2xl border border-[#E5E2D9] bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(msg.id)}
                  className="w-full flex items-start justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAFAF7] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="h-9 w-9 rounded-full bg-[#1D2023] text-[#FCCF00] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-sm text-[#1D2023]">{senderLabel}</span>
                        {isExpanded && (
                          <span className="font-mono text-[11px] text-[#8A8F98]">
                            &lt;{msg.from_address}&gt;
                          </span>
                        )}
                        {msg.state === "queued" && <Badge variant="warning">Queued</Badge>}
                        {msg.state === "scheduled" && <Badge variant="soft">Scheduled</Badge>}
                        {(msg.state === "failed" || msg.delivery_status === "bounced") && (
                          <Badge variant="danger">{msg.delivery_status || "failed"}</Badge>
                        )}
                      </div>
                      {!isExpanded ? (
                        <p className="text-xs text-[#5A6068] truncate mt-0.5">{msg.snippet}</p>
                      ) : (
                        <div className="text-[11px] text-[#5A6068] space-y-0.5 mt-0.5">
                          <div>To: {formatAddresses(msg.to_json) || "-"}</div>
                          {(msg.cc_json || []).length > 0 && (
                            <div>Cc: {formatAddresses(msg.cc_json)}</div>
                          )}
                          {(msg.bcc_json || []).length > 0 && (
                            <div>Bcc: {formatAddresses(msg.bcc_json)}</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-[11px] text-[#8A8F98]">
                    {msg.has_attachments && <Paperclip className="h-3.5 w-3.5" />}
                    <span>{dateStr}</span>
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-[#F0EDE6] px-4 sm:px-5 py-4 space-y-4">
                    {msg.state === "queued" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <span>This email is queued to send shortly.</span>
                        <Button type="button" size="sm" variant="outline" onClick={() => handleUndoSend(msg.id)}>
                          <Undo2 className="h-3.5 w-3.5" /> Undo Send
                        </Button>
                      </div>
                    )}

                    {msg.scheduled_at && msg.state === "scheduled" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-3 py-2 text-xs text-[#5A6068]">
                        <span>Scheduled to send on {formatMailDate(msg.scheduled_at)}.</span>
                        <Button type="button" size="sm" variant="outline" onClick={() => handleUndoSend(msg.id)}>
                          <Undo2 className="h-3.5 w-3.5" /> Cancel Schedule
                        </Button>
                      </div>
                    )}

                    {msg.snoozed_until && (
                      <div className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-3 py-2 text-xs text-[#5A6068]">
                        Snoozed until {formatMailDate(msg.snoozed_until)}.
                      </div>
                    )}

                    {msg.last_error && (
                      <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{msg.last_error}</span>
                      </div>
                    )}

                    {msg.body_html && msg.body_html.trim() ? (
                      <iframe
                        title={`Email message ${msg.id}`}
                        sandbox="allow-popups allow-popups-to-escape-sandbox"
                        srcDoc={buildSandboxedEmailSrcDoc(msg.body_html, loadImages)}
                        className="w-full min-h-[360px] h-[440px] border-0 bg-white rounded-lg"
                      />
                    ) : (
                      <div className="whitespace-pre-wrap text-sm leading-relaxed text-[#1D2023]">
                        {msg.body_text || "(No content)"}
                      </div>
                    )}

                    {(msg.attachments || []).length > 0 && (
                      <div className="border-t border-[#F0EDE6] pt-3 space-y-2">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#8A8F98]">
                          Attachments ({msg.attachments!.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {msg.attachments!.map((att) => (
                            <a
                              key={att.id}
                              href={`/api/mail/attachments/${att.id}/download`}
                              className="inline-flex items-center gap-2 rounded-xl border border-[#D4D0C5] bg-[#FAFAF7] px-3 py-2 text-xs text-[#1D2023] hover:border-[#1D2023] hover:bg-white transition-colors"
                            >
                              <Paperclip className="h-3.5 w-3.5 text-[#5A6068]" />
                              <span className="max-w-[200px] truncate font-medium">{att.original_name}</span>
                              <span className="font-mono text-[10px] text-[#8A8F98]">
                                {formatBytes(att.size_bytes)}
                              </span>
                              <Download className="h-3.5 w-3.5 text-[#5A6068]" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 border-t border-[#F0EDE6] pt-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openReply("reply", msg)}
                      >
                        <Reply className="h-3.5 w-3.5" /> Reply
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openReply("reply_all", msg)}
                      >
                        <ReplyAll className="h-3.5 w-3.5" /> Reply All
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openReply("forward", msg)}
                      >
                        <Forward className="h-3.5 w-3.5" /> Forward
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Reply / Reply All / Forward Box */}
        {replyMode ? (
          <InlineReplyBox
            mode={replyMode}
            target={replyTarget}
            mailboxes={mailboxes}
            defaultMailboxId={message.mailbox_id}
            isAdmin={isAdmin}
            onCancel={() => setReplyMode(null)}
            onSent={() => {
              setReplyMode(null);
              onRefresh(false);
            }}
          />
        ) : (
          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => openReply("reply", latestMsg)}
              className="rounded-full"
            >
              <Reply className="h-4 w-4" /> Reply
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => openReply("reply_all", latestMsg)}
              className="rounded-full"
            >
              <ReplyAll className="h-4 w-4" /> Reply All
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => openReply("forward", latestMsg)}
              className="rounded-full"
            >
              <Forward className="h-4 w-4" /> Forward
            </Button>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Delete Permanently"
        description="Permanently delete this message? This action cannot be undone."
        destructive
        confirmLabel="Delete Permanently"
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          await handlePermanentDelete();
        }}
      />
    </div>
  );
}
