"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Ban, BellOff, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import { isSafeUrl } from "@/lib/utils/sanitize";
import type { MailSubscription } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMailDate } from "./mailUtils";

interface SubscriptionsDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  mailboxId?: number;
}

export function SubscriptionsDialog({ open, onOpenChange, mailboxId }: SubscriptionsDialogProps) {
  const [items, setItems] = useState<MailSubscription[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = mailboxId ? `?mailbox_id=${mailboxId}` : "";
      const res = await apiFetch(`/api/mail/subscriptions${qs}`);
      setItems(unwrapList<MailSubscription>(res.data));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [mailboxId]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const act = async (id: number, action: "unsubscribe" | "block") => {
    try {
      await apiFetch(`/api/mail/subscriptions/${id}/${action}`, { method: "POST" });
      toast.success(action === "unsubscribe" ? "Marked unsubscribed" : "Sender blocked");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Manage Subscriptions & Senders</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-[#5A6068]">
          View detected mailing lists and newsletters. Unsubscribe or block future emails from any sender.
        </p>

        <div className="space-y-2 max-h-80 overflow-y-auto pt-2">
          {loading ? (
            <p className="py-6 text-center text-sm text-[#8A8F98]">Loading subscriptions...</p>
          ) : items.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#8A8F98]">No mailing list subscriptions detected yet.</p>
          ) : (
            items.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm text-[#1D2023] truncate">
                      {sub.sender_name || sub.sender_address}
                    </span>
                    <Badge
                      variant={
                        sub.status === "blocked"
                          ? "danger"
                          : sub.status === "unsubscribed"
                          ? "soft"
                          : "success"
                      }
                    >
                      {sub.status}
                    </Badge>
                  </div>
                  <div className="font-mono text-[11px] text-[#5A6068] truncate">{sub.sender_address}</div>
                  {sub.last_seen_at && (
                    <div className="text-[11px] text-[#8A8F98]">
                      Last seen: {formatMailDate(sub.last_seen_at)}
                    </div>
                  )}
                  {(sub.unsubscribe_http || sub.unsubscribe_mailto) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {sub.unsubscribe_http && isSafeUrl(sub.unsubscribe_http, false) && (
                        <a
                          href={sub.unsubscribe_http}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[10px] text-[#1D2023] underline decoration-[#FCCF00]"
                        >
                          Sender unsubscribe link <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {sub.unsubscribe_mailto && isSafeUrl(sub.unsubscribe_mailto, false) && (
                        <a
                          href={sub.unsubscribe_mailto}
                          className="inline-flex items-center gap-1 font-mono text-[10px] text-[#1D2023] underline decoration-[#FCCF00]"
                        >
                          Unsubscribe via email
                        </a>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {sub.status === "active" && (
                    <Button type="button" size="sm" variant="outline" onClick={() => act(sub.id, "unsubscribe")}>
                      <BellOff className="h-3.5 w-3.5" /> Unsubscribe
                    </Button>
                  )}
                  {sub.status !== "blocked" && (
                    <Button type="button" size="sm" variant="destructive" onClick={() => act(sub.id, "block")}>
                      <Ban className="h-3.5 w-3.5" /> Block
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
