"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, Plus, Trash2, Copy, Check, Search } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { PaginatedData, TeamMember } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Pagination } from "@/components/shared/Pagination";
import { MemberProfileEditor, type ProfileEditorState } from "@/components/shared/MemberProfileEditor";
import { initialsOf } from "@/lib/utils/format";

interface AdminTeamRow extends TeamMember {
  email?: string;
  role?: string;
  is_active?: boolean;
  must_change_password?: boolean;
  mailboxes?: { id: number; address: string; status: string }[];
}

const emptyProfile = (): ProfileEditorState => ({
  name: "",
  role_title: "",
  focus_area: "",
  location: "",
  bio: "",
  skills: [],
  avatar_media: null,
  cv_media: null,
  is_cv_public: false,
  experiences: [],
  educations: [],
  certificates: [],
  links: [],
});

export default function AdminTeamPage() {
  const [data, setData] = useState<PaginatedData<AdminTeamRow> | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<AdminTeamRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminTeamRow | null>(null);
  const [tempCred, setTempCred] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Create fields
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("member");
  const [newRoleTitle, setNewRoleTitle] = useState("");
  const [newMailbox, setNewMailbox] = useState("");

  // Edit full profile state
  const [profileState, setProfileState] = useState<ProfileEditorState>(emptyProfile());
  const [editRole, setEditRole] = useState("member");
  const [editActive, setEditActive] = useState(true);
  const [editPublished, setEditPublished] = useState(true);
  const [editFeatured, setEditFeatured] = useState(false);
  const [editSortOrder, setEditSortOrder] = useState(0);
  const [saving, setSaving] = useState(false);

  const load = async (p = page, q = search) => {
    setLoading(true);
    try {
      const res = await apiFetch<PaginatedData<AdminTeamRow>>(
        `/api/admin/team?page=${p}&per_page=15${q.trim() ? `&search=${encodeURIComponent(q.trim())}` : ""}`
      );
      setData(res.data || null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load team");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(page, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const members = data?.data || [];

  const openEdit = async (row: AdminTeamRow) => {
    try {
      const res = await apiFetch<TeamMember>(`/api/admin/team/${row.id}`);
      const m = res.data || row;
      setEditingMember(row);
      setProfileState({
        name: m.name || "",
        role_title: m.role_title || "",
        focus_area: m.focus_area || "",
        location: m.location || "",
        bio: m.bio || "",
        skills: m.skills || [],
        avatar_media: m.avatar_media || null,
        cv_media: m.cv_media || null,
        is_cv_public: Boolean(m.is_cv_public),
        experiences: m.experiences || [],
        educations: m.educations || [],
        certificates: m.certificates || [],
        links: m.links || [],
      });
      setEditRole(m.user?.role || row.role || "member");
      setEditActive(m.user?.is_active ?? row.is_active ?? true);
      setEditPublished(m.is_published);
      setEditFeatured(m.is_featured);
      setEditSortOrder(m.sort_order || 0);
      setEditOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load member details");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ temporary_password?: string; mailbox_warning?: string }>("/api/admin/team", {
        method: "POST",
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          role: newRole,
          role_title: newRoleTitle,
          auto_mailbox_local: newMailbox.trim(),
          is_published: true,
        }),
      });
      if (res.data?.temporary_password) {
        setTempCred({ email: newEmail, password: res.data.temporary_password });
        setCopied(false);
      }
      if (res.data?.mailbox_warning) {
        toast.warning(res.data.mailbox_warning);
      }
      toast.success("Member created and welcome email queued");
      setCreateOpen(false);
      setNewName("");
      setNewEmail("");
      setNewRoleTitle("");
      setNewMailbox("");
      await load(1, search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setSaving(true);
    try {
      await apiFetch(`/api/admin/team/${editingMember.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: profileState.name,
          role_title: profileState.role_title,
          focus_area: profileState.focus_area,
          location: profileState.location,
          bio: profileState.bio,
          skills: profileState.skills,
          avatar_media_id: profileState.avatar_media?.id || 0,
          cv_media_id: profileState.cv_media?.id || 0,
          is_cv_public: profileState.is_cv_public,
          role: editRole,
          is_active: editActive,
          is_published: editPublished,
          is_featured: editFeatured,
          sort_order: Number(editSortOrder) || 0,
          experiences: profileState.experiences.map((ex, i) => ({
            ...ex,
            start_date: ex.start_date ? ex.start_date.slice(0, 10) : null,
            end_date: ex.is_current || !ex.end_date ? null : ex.end_date.slice(0, 10),
            sort_order: i,
          })),
          educations: profileState.educations.map((ed, i) => ({
            ...ed,
            start_year: Number(ed.start_year) || new Date().getFullYear(),
            end_year: ed.end_year ? Number(ed.end_year) : null,
            sort_order: i,
          })),
          certificates: profileState.certificates.map((ct, i) => ({
            ...ct,
            issued_at: ct.issued_at ? ct.issued_at.slice(0, 10) : null,
            expires_at: ct.expires_at ? ct.expires_at.slice(0, 10) : null,
            sort_order: i,
          })),
          links: profileState.links.map((lk, i) => ({ ...lk, sort_order: i })),
        }),
      });
      toast.success("Member profile saved");
      setEditOpen(false);
      await load(page, search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (m: AdminTeamRow) => {
    try {
      const res = await apiFetch<{ temporary_password?: string }>(`/api/admin/team/${m.id}/reset-password`, {
        method: "POST",
      });
      if (res.data?.temporary_password) {
        setTempCred({ email: m.email || m.name, password: res.data.temporary_password });
        setCopied(false);
      }
      toast.success("Temporary password generated & emailed");
      await load(page, search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reset failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">People & Onboarding</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">Team Members</h1>
        </div>
        <Button variant="accent" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Add Member
        </Button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); setPage(1); void load(1, search); }} className="flex gap-2 max-w-md">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, role, or email..." className="pl-9" />
        </div>
        <Button type="submit" variant="outline">Search</Button>
      </form>

      <div className="rounded-xl border border-[#E5E2D9] bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
            <tr>
              <th className="px-4 py-3 text-left">Member</th>
              <th className="px-4 py-3 text-left">Email</th>
              <th className="px-4 py-3 text-left">Skills</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E2D9]">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5A6068]">Loading...</td></tr>
            ) : members.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-[#5A6068]">No team members yet.</td></tr>
            ) : (
              members.map((m) => {
                const avatar = m.avatar_media?.path_thumb || m.avatar_media?.path_original;
                return (
                  <tr key={m.id} className="hover:bg-[#FAFAF7]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-[#1D2023] text-[#FCCF00] shrink-0 overflow-hidden flex items-center justify-center font-mono text-xs font-semibold">
                          {avatar ? <img src={avatar} alt={m.name} className="h-full w-full object-cover" /> : initialsOf(m.name)}
                        </div>
                        <div>
                          <div className="font-medium text-[#1D2023]">{m.name}</div>
                          <div className="text-xs text-[#5A6068]">{m.role_title || m.role || "Member"}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <div className="font-mono text-xs text-[#5A6068]">{m.email || "-"}</div>
                      {m.mailboxes && m.mailboxes.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {m.mailboxes.map((b) => (
                            <span key={b.id} className="rounded bg-[#FFF5C2] px-1.5 py-0.5 font-mono text-[10px] text-[#1D2023]">
                              {b.address}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {(m.skills || []).slice(0, 3).map((sk) => (
                          <span key={sk} className="rounded-full bg-[#EFECE3] px-2 py-0.5 text-[10px] font-mono">{sk}</span>
                        ))}
                        {(m.skills?.length || 0) > 3 && <span className="text-[10px] text-[#5A6068]">+{m.skills!.length - 3}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 space-x-1 whitespace-nowrap">
                      <Badge variant={m.is_active !== false ? "success" : "danger"}>
                        {m.is_active !== false ? "Active" : "Inactive"}
                      </Badge>
                      {m.must_change_password && <Badge variant="warning">Temp PW</Badge>}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                      <Button size="sm" variant="outline" onClick={() => openEdit(m)}>Edit Profile</Button>
                      <Button size="sm" variant="ghost" onClick={() => handleResetPassword(m)} title="Reset Password">
                        <KeyRound className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(m)} title="Delete Member">
                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {data && (
        <Pagination currentPage={data.current_page} lastPage={data.last_page} total={data.total} perPage={data.per_page} onPageChange={setPage} />
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New Team Member</DialogTitle>
            <DialogDescription>
              A CSPRNG temporary password will be generated and emailed automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5"><Label>Full Name *</Label><Input required value={newName} onChange={(e) => setNewName(e.target.value)} /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Login Email *</Label><Input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} /></div>
              <div className="space-y-1.5">
                <Label>Account Role</Label>
                <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm">
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Role Title</Label><Input value={newRoleTitle} onChange={(e) => setNewRoleTitle(e.target.value)} placeholder="ML Researcher" /></div>
              <div className="space-y-1.5"><Label>Auto @paytrizz.com Box</Label><Input value={newMailbox} onChange={(e) => setNewMailbox(e.target.value)} placeholder="e.g. bima" /></div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" variant="accent" disabled={saving}>{saving ? "Creating..." : "Create Member"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Full Edit Profile Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Edit Profile: {editingMember?.name}</DialogTitle>
            <DialogDescription>Manage photo, rich About bio, skills, experience, education, certificates, and social links.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3 text-xs">
              <div className="space-y-1">
                <Label>Role</Label>
                <select value={editRole} onChange={(e) => setEditRole(e.target.value)} className="h-9 w-full rounded-md border border-[#D4D0C5] bg-white px-2 text-xs">
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Sort Order</Label>
                <Input type="number" value={editSortOrder} onChange={(e) => setEditSortOrder(Number(e.target.value))} className="h-9 bg-white text-xs" />
              </div>
              <label className="flex flex-col justify-center gap-1.5"><span>Active</span><Switch checked={editActive} onCheckedChange={setEditActive} /></label>
              <label className="flex flex-col justify-center gap-1.5"><span>Public Profile</span><Switch checked={editPublished} onCheckedChange={setEditPublished} /></label>
              <label className="flex flex-col justify-center gap-1.5"><span>Featured</span><Switch checked={editFeatured} onCheckedChange={setEditFeatured} /></label>
            </div>

            <MemberProfileEditor state={profileState} onChange={setProfileState} mediaEndpoint="/api/admin/media" />

            <div className="flex justify-end gap-2 border-t border-[#E5E2D9] pt-4">
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button type="submit" variant="accent" disabled={saving}>{saving ? "Saving..." : "Save Full Profile"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* One-time Password Modal */}
      <Dialog open={Boolean(tempCred)} onOpenChange={() => setTempCred(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>One-Time Temporary Password</DialogTitle>
            <DialogDescription>Copy this password now. It is redacted after delivery.</DialogDescription>
          </DialogHeader>
          {tempCred && (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#E5E2D9] bg-[#FAFAF7] p-3 font-mono text-xs space-y-1">
                <div><strong>Email:</strong> {tempCred.email}</div>
                <div><strong>Temp PW:</strong> {tempCred.password}</div>
              </div>
              <Button
                variant="accent"
                className="w-full"
                onClick={async () => {
                  await navigator.clipboard.writeText(tempCred.password);
                  setCopied(true);
                  toast.success("Copied!");
                }}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy Temporary Password"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={() => setDeleteTarget(null)}
        title="Delete Member"
        description={`Remove ${deleteTarget?.name} and revoke all active sessions?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await apiFetch(`/api/admin/team/${deleteTarget.id}`, { method: "DELETE" });
            toast.success("Member removed");
            setDeleteTarget(null);
            await load(page, search);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Delete failed");
          }
        }}
      />
    </div>
  );
}
