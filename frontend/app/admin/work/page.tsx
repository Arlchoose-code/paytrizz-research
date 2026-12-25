"use client";

import React, { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { Contributor, MediaAsset, PaginatedData, WorkProject, WorkProjectImage } from "@/types";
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
import { GalleryPickerDialog } from "@/components/shared/GalleryPickerDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Pagination } from "@/components/shared/Pagination";
import { useDraftAutosave, clearDraftAutosave, loadDraftAutosave } from "@/hooks/useDraftAutosave";

export default function AdminWorkPage() {
  const [data, setData] = useState<PaginatedData<WorkProject> | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<WorkProject | null>(null);
  const [delTarget, setDelTarget] = useState<WorkProject | null>(null);

  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [challenge, setChallenge] = useState("");
  const [solution, setSolution] = useState("");
  const [result, setResult] = useState("");
  const [content, setContent] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [status, setStatus] = useState("draft");
  const [scheduledPublishAt, setScheduledPublishAt] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [startedAt, setStartedAt] = useState("");
  const [completedAt, setCompletedAt] = useState("");
  const [isCaseStudy, setIsCaseStudy] = useState(true);
  const [categoryId, setCategoryId] = useState("");
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [gallery, setGallery] = useState<WorkProjectImage[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [cover, setCover] = useState<MediaAsset | null>(null);
  const [contributors, setContributors] = useState<Contributor[]>([]);
  const [saving, setSaving] = useState(false);

  const draftKey = editing ? `paytrizz:draft:work:${editing.id}` : "paytrizz:draft:work:new";
  useDraftAutosave({
    storageKey: draftKey,
    enabled: open && !saving,
    dirty: Boolean(title.trim() || excerpt.trim() || content.trim()),
    data: { title, excerpt, content },
  });

  const load = async (p = page, q = search, st = statusFilter) => {
    const params = new URLSearchParams({ page: String(p), per_page: "12" });
    if (q.trim()) params.set("search", q.trim());
    if (st !== "all") params.set("status", st);
    const res = await apiFetch<PaginatedData<WorkProject>>(`/api/admin/work?${params.toString()}`);
    setData(res.data || null);
  };

  useEffect(() => {
    void load(page, search, statusFilter).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter]);

  const items = data?.data || [];

  const openNew = () => {
    setEditing(null);
    const saved = loadDraftAutosave<{ title?: string; excerpt?: string; content?: string }>("paytrizz:draft:work:new");
    setTitle(saved?.data?.title || "");
    setClientName("");
    setExcerpt(saved?.data?.excerpt || "");
    setChallenge("");
    setSolution("");
    setResult("");
    setContent(saved?.data?.content || "");
    if (saved?.data?.title || saved?.data?.excerpt) {
      toast.info("Restored unsaved project draft");
    }
    setProjectUrl("");
    setRepoUrl("");
    setStatus("draft");
    setScheduledPublishAt("");
    setReviewNote("");
    setStartedAt("");
    setCompletedAt("");
    setIsCaseStudy(true);
    setCategoryId("");
    setTagIds([]);
    setGallery([]);
    setIsFeatured(false);
    setCover(null);
    setContributors([]);
    setOpen(true);
  };

  const openEdit = (w: WorkProject) => {
    setEditing(w);
    setTitle(w.title);
    setClientName(w.client_name || "");
    setExcerpt(w.excerpt || "");
    setChallenge(w.challenge || "");
    setSolution(w.solution || "");
    setResult(w.result || "");
    setContent(w.content || "");
    setProjectUrl(w.project_url || "");
    setRepoUrl(w.repo_url || "");
    setStatus(w.status);
    setScheduledPublishAt(w.scheduled_publish_at ? w.scheduled_publish_at.slice(0, 16) : "");
    setReviewNote(w.review_note || "");
    setStartedAt(w.started_at ? w.started_at.slice(0, 10) : "");
    setCompletedAt(w.completed_at ? w.completed_at.slice(0, 10) : "");
    setIsCaseStudy(w.is_case_study !== false);
    setCategoryId(w.category_id ? String(w.category_id) : "");
    setTagIds((w.tags || []).map((t) => t.id));
    setGallery(w.images || []);
    setIsFeatured(w.is_featured);
    setCover(w.cover_media || null);
    setContributors(w.contributors || []);
    setOpen(true);
  };

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    const payload = {
      title,
      client_name: clientName,
      excerpt,
      challenge,
      solution,
      result,
      content: content || "<p>Project details.</p>",
      project_url: projectUrl,
      repo_url: repoUrl,
      status,
      scheduled_publish_at: status === "draft" ? scheduledPublishAt : "",
      review_note: reviewNote,
      started_at: editing ? startedAt || "" : startedAt || null,
      completed_at: editing ? completedAt || "" : completedAt || null,
      category_id: categoryId ? Number(categoryId) : editing ? 0 : null,
      tag_ids: tagIds,
      is_featured: isFeatured,
      is_case_study: isCaseStudy,
      images: gallery
        .filter((g) => g.media_id)
        .map((g, idx) => ({ media_id: g.media_id, caption: g.caption || "", sort_order: idx })),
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
        await apiFetch(`/api/admin/work/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Project updated");
      } else {
        await apiFetch("/api/admin/work", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Project created");
      }
      clearDraftAutosave(draftKey);
      setOpen(false);
      await load(page, search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save project");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Applied Engineering Portfolio</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Work & Case Studies</h1>
        </div>
        <Button variant="accent" onClick={openNew}><Plus className="h-4 w-4" /> Add New Project</Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {["all", "draft", "pending", "published", "rejected"].map((st) => (
            <Button key={st} size="sm" variant={statusFilter === st ? "default" : "outline"} onClick={() => { setPage(1); setStatusFilter(st); }} className="capitalize">
              {st}
            </Button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); void load(1, search, statusFilter); }} className="flex gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search projects..." className="pl-9" />
          </div>
          <Button type="submit" variant="outline">Search</Button>
        </form>
      </div>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto max-w-full min-w-0">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr>
              <th className="px-4 py-3 text-left">Project</th>
              <th className="px-4 py-3 text-left">Client</th>
              <th className="px-4 py-3 text-left">Contributors</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {items.map((w) => (
              <tr key={w.id} className="hover:bg-[#FAFAF7]">
                <td className="px-4 py-3">
                  <div className="font-medium text-[#1D2023]">{w.title}</div>
                  <div className="font-mono text-xs text-[#5A6068]">{w.slug}</div>
                </td>
                <td className="px-4 py-3 text-xs text-[#5A6068]">{w.client_name || "-"}</td>
                <td className="px-4 py-3 text-xs text-[#2A2E33]">
                  {w.contributors && w.contributors.length > 0 ? (
                    <>
                      {w.contributors.slice(0, 2).map((c) => c.member?.name || `#${c.member_id}`).join(", ")}
                      {w.contributors.length > 2 ? ` +${w.contributors.length - 2}` : ""}
                    </>
                  ) : (
                    <span className="text-[#8E939A]">None</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={w.status === "published" ? "success" : w.status === "pending" ? "warning" : "soft"}>{w.status}</Badge>
                    {w.status === "draft" && w.scheduled_publish_at && (
                      <Badge variant="accent">Scheduled</Badge>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                  <Button size="sm" variant="outline" onClick={() => openEdit(w)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDelTarget(w)}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>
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
          <DialogHeader><DialogTitle>{editing ? `Edit ${editing.title}` : "Add New Project"}</DialogTitle></DialogHeader>
          <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Project Title *</Label><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Client Name</Label><Input value={clientName} onChange={(e) => setClientName(e.target.value)} /></div>
            </div>
            <div className="space-y-1.5"><Label>Short Excerpt *</Label><Textarea required minLength={5} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={2} /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Live Project URL</Label><Input value={projectUrl} onChange={(e) => setProjectUrl(e.target.value)} placeholder="https://academyprometheus.com" /></div>
              <div className="space-y-1.5"><Label>Repository URL</Label><Input value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://github.com/..." /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div className="space-y-1.5">
                <Label>Publication Status</Label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm">
                  <option value="draft">Draft</option>
                  <option value="pending">Pending Review</option>
                  <option value="published">Published</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div className="space-y-1.5"><Label>Started</Label><Input type="date" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Completed</Label><Input type="date" value={completedAt} onChange={(e) => setCompletedAt(e.target.value)} /></div>
              <label className="flex items-center justify-between rounded-lg border border-[#E5E2D9] px-3 h-10 text-sm">
                <span>Featured</span>
                <Switch checked={isFeatured} onCheckedChange={setIsFeatured} />
              </label>
            </div>
            <label className="flex items-center justify-between rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] px-3 py-2 text-sm max-w-xs">
              <span>Full Case Study Format</span>
              <Switch checked={isCaseStudy} onCheckedChange={setIsCaseStudy} />
            </label>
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
              scope="work"
              mode="admin"
              categoryId={categoryId}
              onCategoryChange={setCategoryId}
              selectedTagIds={tagIds}
              onTagsChange={setTagIds}
            />
            <div className="space-y-1.5">
              <Label>Cover Image</Label>
              <ImagePickerDialog module="work" mediaId={cover?.id || null} previewUrl={cover?.path_thumb || cover?.path_original} onChange={setCover} />
            </div>

            <div className="space-y-3 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
                <div className="space-y-0.5">
                  <Label>Project Gallery Images ({gallery.length})</Label>
                  <p className="text-[11px] text-[#5A6068]">
                    Upload multiple photos at once or pick several from the Media Library.
                  </p>
                </div>
                <GalleryPickerDialog
                  label="Add / Upload Photos"
                  endpoint="/api/admin/media"
                  module="work"
                  existingMediaIds={gallery.map((g) => g.media_id)}
                  onAdd={(items) =>
                    setGallery((prev) => [
                      ...prev,
                      ...items.map((m, i) => ({
                        media_id: m.id,
                        caption: "",
                        sort_order: prev.length + i,
                        media: m,
                      })),
                    ])
                  }
                />
              </div>
              {gallery.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {gallery.map((g, idx) => (
                    <div key={`${g.media_id}-${idx}`} className="flex items-center gap-2 rounded-lg border border-[#E5E2D9] bg-white p-2 min-w-0">
                      {g.media?.path_thumb || g.media?.path_original ? (
                        <img src={g.media.path_thumb || g.media.path_original} alt={g.caption || "Gallery"} className="h-12 w-16 rounded object-cover shrink-0" />
                      ) : (
                        <div className="h-12 w-16 rounded bg-[#EFECE4] shrink-0" />
                      )}
                      <Input
                        placeholder="Image caption..."
                        value={g.caption || ""}
                        onChange={(e) => {
                          const c = [...gallery];
                          c[idx] = { ...c[idx], caption: e.target.value };
                          setGallery(c);
                        }}
                        className="h-8 text-xs min-w-0 flex-1"
                      />
                      <div className="flex items-center gap-0.5 shrink-0">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={idx === 0}
                          title="Move up"
                          onClick={() => {
                            const c = [...gallery];
                            [c[idx - 1], c[idx]] = [c[idx], c[idx - 1]];
                            setGallery(c.map((item, j) => ({ ...item, sort_order: j })));
                          }}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={idx === gallery.length - 1}
                          title="Move down"
                          onClick={() => {
                            const c = [...gallery];
                            [c[idx + 1], c[idx]] = [c[idx], c[idx + 1]];
                            setGallery(c.map((item, j) => ({ ...item, sort_order: j })));
                          }}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          title="Remove"
                          onClick={() => setGallery(gallery.filter((_, j) => j !== idx).map((item, j) => ({ ...item, sort_order: j })))}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <ContributorsPicker value={contributors} onChange={setContributors} label="Assigned Project Team" />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1.5"><Label>Challenge</Label><Textarea value={challenge} onChange={(e) => setChallenge(e.target.value)} rows={3} /></div>
              <div className="space-y-1.5"><Label>Solution</Label><Textarea value={solution} onChange={(e) => setSolution(e.target.value)} rows={3} /></div>
              <div className="space-y-1.5"><Label>Result</Label><Textarea value={result} onChange={(e) => setResult(e.target.value)} rows={3} /></div>
            </div>

            <div className="space-y-1.5">
              <Label>Full Project Content & Details (TipTap Write | Preview)</Label>
              <RichTextEditor value={content} onChange={setContent} placeholder="Use H2, H3, lists, tables, and blockquotes..." />
            </div>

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
                {saving ? "Saving..." : "Save Project"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(delTarget)}
        onOpenChange={() => setDelTarget(null)}
        title="Delete Project"
        description={`Delete ${delTarget?.title}?`}
        destructive
        confirmLabel="Delete"
        onConfirm={async () => {
          if (!delTarget) return;
          await apiFetch(`/api/admin/work/${delTarget.id}`, { method: "DELETE" });
          toast.success("Project deleted");
          setDelTarget(null);
          await load(page, search);
        }}
      />
    </div>
  );
}
