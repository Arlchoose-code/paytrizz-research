"use client";

import React, { useState } from "react";
import { Pencil, Trash2, Plus, Check, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { MailLabel } from "@/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/card";
import { MAILBOX_COLORS } from "./mailUtils";

interface LabelsDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  labels: MailLabel[];
  onRefresh: () => void;
}

export function LabelsDialog({ open, onOpenChange, labels, onRefresh }: LabelsDialogProps) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#FCCF00");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#FCCF00");
  const [busy, setBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await apiFetch("/api/mail/labels", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), color }),
      });
      setName("");
      toast.success("Label created");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create label");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (id: number) => {
    if (!editName.trim()) return;
    setBusy(true);
    try {
      await apiFetch(`/api/mail/labels/${id}`, {
        method: "PUT",
        body: JSON.stringify({ name: editName.trim(), color: editColor }),
      });
      setEditingId(null);
      toast.success("Label updated");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update label");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/mail/labels/${id}`, { method: "DELETE" });
      toast.success("Label deleted");
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete label");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Manage Labels</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleCreate} className="space-y-3 border-b border-[#E5E2D9] pb-4">
          <div className="space-y-1.5">
            <Label>New Label Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Research, Urgent, Clients"
              required
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {MAILBOX_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`h-6 w-6 rounded-full border-2 transition-transform ${
                    color === c ? "border-[#1D2023] scale-110" : "border-transparent"
                  }`}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
            <Button type="submit" size="sm" variant="accent" disabled={busy || !name.trim()}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </form>

        <div className="space-y-2 max-h-64 overflow-y-auto pt-1">
          {labels.length === 0 ? (
            <p className="text-sm text-[#8A8F98] text-center py-4">No labels created yet.</p>
          ) : (
            labels.map((lbl) => (
              <div
                key={lbl.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-3 py-2"
              >
                {editingId === lbl.id ? (
                  <div className="flex-1 space-y-2">
                    <Input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="h-8 bg-white"
                    />
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1">
                        {MAILBOX_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setEditColor(c)}
                            style={{ backgroundColor: c }}
                            className={`h-5 w-5 rounded-full border-2 ${
                              editColor === c ? "border-[#1D2023]" : "border-transparent"
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="accent"
                          className="h-7 px-2"
                          disabled={busy}
                          onClick={() => handleSaveEdit(lbl.id)}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2"
                          onClick={() => setEditingId(null)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3 w-3 rounded-full shrink-0 border border-black/10"
                        style={{ backgroundColor: lbl.color || "#FCCF00" }}
                      />
                      <span className="text-sm text-[#1D2023] truncate">{lbl.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(lbl.id);
                          setEditName(lbl.name);
                          setEditColor(lbl.color || "#FCCF00");
                        }}
                        className="rounded p-1.5 text-[#5A6068] hover:bg-white hover:text-[#1D2023]"
                        aria-label={`Edit ${lbl.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(lbl.id)}
                        className="rounded p-1.5 text-red-600 hover:bg-red-50"
                        aria-label={`Delete ${lbl.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
