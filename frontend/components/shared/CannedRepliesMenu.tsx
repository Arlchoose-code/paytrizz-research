"use client";

import React, { useEffect, useState } from "react";
import { FileText, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { CannedReply } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/card";

export function CannedRepliesMenu({
  onInsert,
  isAdmin = false,
  align = "left",
}: {
  onInsert: (reply: CannedReply) => void;
  isAdmin?: boolean;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [items, setItems] = useState<CannedReply[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [scope, setScope] = useState<"personal" | "shared">("personal");

  const load = async () => {
    try {
      const res = await apiFetch("/api/canned-replies");
      setItems(unwrapList<CannedReply>(res.data));
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    if (open || manageOpen) void load();
  }, [open, manageOpen]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setSubject("");
    setBodyText("");
    setScope("personal");
  };

  const startEdit = (it: CannedReply) => {
    setEditingId(it.id);
    setTitle(it.title);
    setSubject(it.subject || "");
    setBodyText(it.body_text || "");
    setScope(it.scope === "shared" ? "shared" : "personal");
  };

  const saveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const escaped = bodyText
        .trim()
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");
      const payload = {
        title: title.trim(),
        subject: subject.trim(),
        scope: isAdmin ? scope : "personal",
        body_text: bodyText.trim(),
        body_html: `<p>${escaped}</p>`,
      };
      if (editingId) {
        await apiFetch(`/api/canned-replies/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Saved reply updated");
      } else {
        await apiFetch("/api/canned-replies", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Saved reply created");
      }
      resetForm();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save template");
    }
  };

  const remove = async (id: number) => {
    try {
      await apiFetch(`/api/canned-replies/${id}`, { method: "DELETE" });
      if (editingId === id) resetForm();
      toast.success("Saved reply deleted");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  };

  return (
    <div className="relative inline-block">
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen((v) => !v)}>
        <FileText className="h-3.5 w-3.5" /> Saved Replies
      </Button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className={`absolute ${align === "right" ? "right-0" : "left-0"} bottom-10 z-40 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-[#D4D0C5] bg-white p-2 shadow-xl space-y-1`}>
            <div className="flex items-center justify-between px-2 py-1 border-b border-[#E5E2D9]">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5A6068]">Insert Reply</span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setManageOpen(true);
                }}
                className="text-[11px] font-medium text-[#1D2023] hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5 pt-1">
              {items.length === 0 ? (
                <div className="px-2 py-3 text-xs text-[#8E939A]">No saved replies yet.</div>
              ) : (
                items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => {
                      onInsert(it);
                      setOpen(false);
                    }}
                    className="w-full rounded-lg px-2.5 py-2 text-left hover:bg-[#FFF5C2]/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#1D2023] truncate">{it.title}</span>
                      <Badge variant="soft">{it.scope}</Badge>
                    </div>
                    <div className="text-[11px] text-[#5A6068] truncate">{it.body_text}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}

      <Dialog open={manageOpen} onOpenChange={(v) => { setManageOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Manage Saved Replies</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTemplate} className="space-y-3 border-b border-[#E5E2D9] pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Template Title *</Label>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Follow-up Call" />
              </div>
              {isAdmin && (
                <div className="space-y-1">
                  <Label>Scope</Label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as "personal" | "shared")}
                    className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm"
                  >
                    <option value="personal">Personal</option>
                    <option value="shared">Shared (Team)</option>
                  </select>
                </div>
              )}
            </div>
            <div className="space-y-1">
              <Label>Optional Subject</Label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Re: ..." />
            </div>
            <div className="space-y-1">
              <Label>Message Body *</Label>
              <Textarea required rows={3} value={bodyText} onChange={(e) => setBodyText(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" variant="accent">
                {editingId ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {editingId ? "Update Template" : "Save Template"}
              </Button>
              {editingId && (
                <Button type="button" size="sm" variant="ghost" onClick={resetForm}>
                  <X className="h-3.5 w-3.5" /> Cancel
                </Button>
              )}
            </div>
          </form>
          <div className="max-h-56 overflow-y-auto space-y-2">
            {items.map((it) => (
              <div key={it.id} className="flex items-start justify-between gap-2 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#1D2023]">{it.title}</span>
                    <Badge variant="soft">{it.scope}</Badge>
                  </div>
                  <p className="text-[#5A6068] mt-1 line-clamp-2">{it.body_text}</p>
                </div>
                {(it.scope === "personal" || isAdmin) && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(it)}
                      className="text-[#5A6068] hover:text-[#1D2023] p-1 cursor-pointer"
                      aria-label="Edit saved reply"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(it.id)}
                      className="text-red-600 hover:text-red-800 p-1 cursor-pointer"
                      aria-label="Delete saved reply"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
