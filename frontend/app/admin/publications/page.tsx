"use client";

import React, { useEffect, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { Contributor, MediaAsset, PaginatedData, Publication } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RichTextEditor } from "@/components/shared/RichTextEditor";
import { ContributorsPicker } from "@/components/shared/ContributorsPicker";
import { InlineTaxonomyPicker } from "@/components/shared/InlineTaxonomyPicker";
import { ImagePickerDialog } from "@/components/shared/ImagePickerDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Pagination } from "@/components/shared/Pagination";
import { useDraftAutosave, clearDraftAutosave, loadDraftAutosave } from "@/hooks/useDraftAutosave";

export default function AdminPublicationsPage() {
  const [data, setData] = useState<PaginatedData<Publication> | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Publication | null>(null);
  const [delTarget, setDelTarget] = useState<Publication | null>(null);

  const [type, setType] = useState<"research" | "newsroom">("research");
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [paperUrl, setPaperUrl] = useState("");
  const [codeUrl, setCodeUrl] = useState("");
  const [bibtex, setBibtex] = useState("");
  const [status, setStatus] = useState("draft");
  const [scheduledPublishAt, setScheduledPublishAt] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [cover, setCover] = useState<MediaAsset | null>(null);
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [saving, setSaving] = useState(false);

  const draftKey = editing ? `paytrizz:draft:pub:${editing.id}` : "paytrizz:draft:pub:new";
  useDraftAutosave({
    storageKey: draftKey,
    enabled: open && !saving,
    dirty: Boolean(title.trim() || excerpt.trim() || content.trim()),
    data: { title, excerpt, content },
  });

  const load = async (p = page, q = search, t = filterType, st = statusFilter) => {
    const params = new URLSearchParams({ page: String(p), per_page: "12" });
    if (t !== "all") params.set("type", t);
    if (st !== "all") params.set("status", st);
    if (q.trim()) params.set("search", q.trim());
    const res = await apiFetch<PaginatedData<Publication>>(`/api/admin/publications?${params.toString()}`);
    setData(res.data || null);
  };

  useEffect(() => {
    void load(page, search, filterType, statusFilter).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filterType, statusFilter]);

  const items = data?.data || [];

  const openNew = () => {
    setEditing(null);
    const saved = loadDraftAutosave<{ title?: string; excerpt?: string; content?: string }>("paytrizz:draft:pub:new");
    setType("research");
    setTitle(saved?.data?.title || "");
    setExcerpt(saved?.data?.excerpt || "");
    setContent(saved?.data?.content || "");
    if (saved?.data?.title || saved?.data?.excerpt) {
      toast.info("Restored unsaved publication draft");
    }
    setPaperUrl("");
    setCodeUrl("");
    setBibtex("");
    setStatus("draft");
    setScheduledPublishAt("");
    setReviewNote("");
    setCategoryId("");
    setTagIds([]);
    setIsFeatured(false);
    setCover(null);
    setContributors([]);
    setOpen(true);
  };

  const openEdit = (p: Publication) => {
    setEditing(p);
    setType(p.type);
    setTitle(p.title);
    setExcerpt(p.excerpt || "");
    setContent(p.content || "");
    setPaperUrl(p.paper_url || "");
    setCodeUrl(p.code_url || "");
    setBibtex(p.bibtex || "");
    setStatus(p.status);
    setScheduledPublishAt(p.scheduled_publish_at ? p.scheduled_publish_at.slice(0, 16) : "");
    setReviewNote(p.review_note || "");
    setCategoryId(p.category_id ? String(p.category_id) : "");
    setTagIds((p.tags || []).map((t) => t.id));
    setIsFeatured(p.is_featured);
    setCover(p.cover_media || null);
    setContributors(p.contributors || []);
    setOpen(true);
  };

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    const payload = {
      type,
      title,
      excerpt,
      content: content || "<p>Publication body.</p>",
      paper_url: paperUrl,
      code_url: codeUrl,
      bibtex,
      status,
      scheduled_publish_at: status === "draft" ? scheduledPublishAt : "",
      review_note: reviewNote,
      category_id: categoryId ? Number(categoryId) : editing ? 0 : null,
      tag_ids: tagIds,
      is_featured: isFeatured,
      cover_media_id: cover?.id || null,
      clear_cover: !cover,
      contributors: contributors.map((c, i) => ({
        member_id: c.member_id,
        role_label: c.role_label,
        sort_order: i + 1,
      })),
    };
    try {
      if (editing) {
        await apiFetch(`/api/admin/publications/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Publication updated");
      } else {
        await apiFetch("/api/admin/publications", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Publication created");
      }
      clearDraftAutosave(draftKey);
      setOpen(false);
      await load(page, search, filterType);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save publication");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Research & Dispatches</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Publications</h1>
        </div>
        <Button variant="accent" onClick={openNew}><Plus className="h-4 w-4" /> New Publication</Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1.5">
          {["all", "research", "newsroom"].map((t) => (
            <Button key={t} size="sm" variant={filterType === t ? "default" : "outline"} onClick={() => { setPage(1); setFilterType(t); }} className="capitalize">
              {t}
            </Button>
          ))}
        </div>
        <select
          value={statusFilter}
          onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}
          className="h-9 rounded-md border border-[#D4D0C5] bg-white px-3 text-xs capitalize"
        >
          <option value="all">All Status</option>
          <option value="draft">Draft</option>
          <option value="pending">Pending</option>
          <option value="published">Published</option>
          <option value="rejected">Rejected</option>
        </select>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); void load(1, search, filterType, statusFilter); }} className="flex gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search publications..." className="pl-9" />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr>
              <th className="px-4 py-3 text-left">Title</th>
              <th className="px-4 py-3 text-left">Type</th>
              <th className="px-4 py-3 text-left">Authors</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {items.map((p) => (
              <tr key={p.id} className="hover:bg-[#FAFAF7]">
                <td className="px-4 py-3">
                  <div className="font-medium text-[#1D2023]">{p.title}</div>
                  <div className="font-mono text-xs text-[#5A6068]">{p.reading_minutes} min · {p.slug}</div>
                </td>
                <td className="px-4 py-3"><Badge variant="soft">{p.type}</Badge></td>
                <td className="px-4 py-3 text-xs text-[#2A2E33]">
                  {p.contributors && p.contributors.length > 0 ? (
                    <>
                      {p.contributors.slice(0, 2).map((c) => c.member?.name || `#${c.member_id}`).join(", ")}
                      {p.contributors.length > 2 ? ` +${p.contributors.length - 2}` : ""}
                    </>
                  ) : (
                    <span className="text-[#8E939A]">None</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={
                        p.status === "published"
                          ? "success"
                          : p.status === "pending"
                          ? "warning"
                          : p.status === "rejected"
                          ? "danger"
                          : "soft"
                      }
                    >
                      {p.status}
                    </Badge>
                    {p.status === "draft" && p.scheduled_publish_at && (
                      <Badge variant="accent">Scheduled</Badge>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                  <Button size="sm" variant="outline" onClick={() => openEdit(p)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDelTarget(p)}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && (
        <Pagination currentPage={data.current_page} lastPage={data.last_page} total={data.total} perPage={data.per_page} onPageChange={setPage} />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader><DialogTitle>{editing ? `Edit Publication` : "New Publication"}</DialogTitle></DialogHeader>
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5"><Label>Title *</Label><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <select
                  value={type}
                  disabled={Boolean(editing)}
                  onChange={(e) => {
                    setType(e.target.value as "research" | "newsroom");
                    setCategoryId("");
                  }}
                  className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm disabled:opacity-60"
                >
                  <option value="research">Research</option>
                  <option value="newsroom">Newsroom</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5"><Label>Excerpt *</Label><Textarea required minLength={5} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={2} /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Paper URL</Label><Input value={paperUrl} onChange={(e) => setPaperUrl(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Code URL</Label><Input value={codeUrl} onChange={(e) => setCodeUrl(e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm">
                  <option value="draft">Draft</option>
                  <option value="pending">Pending Review</option>
                  <option value="published">Published</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <label className="flex items-center justify-between rounded-lg border border-[#E5E2D9] px-3 h-10 text-sm">
                <span>Featured</span>
                <Switch checked={isFeatured} onCheckedChange={setIsFeatured} />
              </label>
            </div>
            {status === "draft" && (
              <div className="space-y-1.5 max-w-sm">
                <Label>Schedule Auto-Publish (Optional)</Label>
                <Input
                  type="datetime-local"
                  value={scheduledPublishAt}
                  onChange={(e) => setScheduledPublishAt(e.target.value)}
                />
              </div>
            )}
            {(status === "rejected" || reviewNote) && (
              <div className="space-y-1.5">
                <Label>Review Note</Label>
                <Input value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="Feedback or rejection reason..." />
              </div>
            )}
            <InlineTaxonomyPicker
              scope={type}
              mode="admin"
              categoryId={categoryId}
              onCategoryChange={setCategoryId}
              selectedTagIds={tagIds}
              onTagsChange={setTagIds}
            />
            <ImagePickerDialog module="publication" mediaId={cover?.id || null} previewUrl={cover?.path_thumb || cover?.path_original} onChange={setCover} />
            <ContributorsPicker value={contributors} onChange={setContributors} label="Authors" />
            <RichTextEditor value={content} onChange={setContent} placeholder="Write the technical report or newsroom update..." />
            <div className="space-y-1.5"><Label>BibTeX</Label><Textarea value={bibtex} onChange={(e) => setBibtex(e.target.value)} rows={3} /></div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button
                type="button"
                variant="accent"
                disabled={saving}
                onClick={(e) => {
                  const form = e.currentTarget.form;
                  if (form && !form.reportValidity()) return;
                  void save();
                }}
              >
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(delTarget)}
        onOpenChange={() => setDelTarget(null)}
        title="Delete Publication"
        description={`Delete ${delTarget?.title}?`}
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!delTarget) return;
          await apiFetch(`/api/admin/publications/${delTarget.id}`, { method: "DELETE" });
          toast.success("Publication deleted");
          setDelTarget(null);
          await load(page, search, filterType);
        }}
      />
    </div>
  );
}
