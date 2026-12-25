"use client";

import React, { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { SocialLink } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { SocialIcon, SOCIAL_PLATFORMS } from "@/components/shared/SocialIcon";

export default function AdminSocialsPage() {
  const [items, setItems] = useState<SocialLink[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SocialLink | null>(null);
  const [delTarget, setDelTarget] = useState<SocialLink | null>(null);

  const [platform, setPlatform] = useState("github");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [sortOrder, setSortOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);

  const load = async () => {
    const res = await apiFetch("/api/admin/socials");
    setItems(unwrapList<SocialLink>(res.data));
  };

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  const openNew = () => {
    setEditing(null);
    setPlatform("github");
    setLabel("");
    setUrl("");
    setSortOrder(items.length + 1);
    setIsActive(true);
    setOpen(true);
  };

  const openEdit = (s: SocialLink) => {
    setEditing(s);
    setPlatform(s.platform);
    setLabel(s.label);
    setUrl(s.url);
    setSortOrder(s.sort_order);
    setIsActive(s.is_active);
    setOpen(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { platform, label, icon_name: platform, url, is_active: isActive, sort_order: Number(sortOrder) };
    try {
      if (editing) {
        await apiFetch(`/api/admin/socials/${editing.id}`, { method: "PUT", body: JSON.stringify(body) });
        toast.success("Social link updated");
      } else {
        await apiFetch("/api/admin/socials", { method: "POST", body: JSON.stringify(body) });
        toast.success("Social link added");
      }
      setOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Channels</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Social Links</h1>
        </div>
        <Button variant="accent" onClick={openNew}><Plus className="h-4 w-4" /> Add Social</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {items.map((s) => (
          <div key={s.id} className="rounded-xl border border-[#E5E2D9] bg-white p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="h-9 w-9 rounded-lg bg-[#F7F6F2] border border-[#E5E2D9] flex items-center justify-center text-[#1D2023] shrink-0">
                <SocialIcon platform={s.platform} className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-[#1D2023]">{s.label}</span>
                  <Badge variant={s.is_active ? "success" : "danger"}>{s.is_active ? "Active" : "Off"}</Badge>
                </div>
                <div className="font-mono text-xs text-[#5A6068] truncate">{s.url}</div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button size="icon" variant="ghost" onClick={() => openEdit(s)}><Pencil className="h-3.5 w-3.5" /></Button>
              <Button size="icon" variant="ghost" onClick={() => setDelTarget(s)}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit Social Link" : "Add Social Link"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <div className="space-y-1">
              <Label>Platform</Label>
              <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-2 text-sm">
                {SOCIAL_PLATFORMS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label>Label *</Label><Input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="GitHub" /></div>
            <div className="space-y-1"><Label>URL *</Label><Input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/..." /></div>
            <div className="space-y-1"><Label>Sort Order</Label><Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} /></div>
            <div className="flex items-center justify-between text-sm"><span>Active</span><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="accent">Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(delTarget)}
        onOpenChange={() => setDelTarget(null)}
        title="Delete Social Link"
        description={`Delete "${delTarget?.label}"?`}
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!delTarget) return;
          await apiFetch(`/api/admin/socials/${delTarget.id}`, { method: "DELETE" });
          toast.success("Deleted");
          setDelTarget(null);
          await load();
        }}
      />
    </div>
  );
}
