"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import type { TeamMember } from "@/types";
import { Button } from "@/components/ui/button";
import { MemberProfileEditor, type ProfileEditorState } from "@/components/shared/MemberProfileEditor";

export default function PortalProfilePage() {
  const [slug, setSlug] = useState<string>("");
  const [state, setState] = useState<ProfileEditorState>({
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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<TeamMember>("/api/portal/profile");
      const p = res.data;
      if (!p) return;
      setSlug(p.slug || "");
      setState({
        name: p.name || "",
        role_title: p.role_title || "",
        focus_area: p.focus_area || "",
        location: p.location || "",
        bio: p.bio || "",
        skills: p.skills || [],
        avatar_media: p.avatar_media || null,
        cv_media: p.cv_media || null,
        is_cv_public: Boolean(p.is_cv_public),
        experiences: p.experiences || [],
        educations: p.educations || [],
        certificates: p.certificates || [],
        links: p.links || [],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.name.trim()) {
      toast.error("Full Name is required (Photo, About & Skills tab)");
      return;
    }
    const badExp = state.experiences.findIndex((ex) => !ex.company.trim() || !ex.position.trim());
    if (badExp >= 0) {
      toast.error(`Experience #${badExp + 1} requires Company and Position`);
      return;
    }
    const badEdu = state.educations.findIndex((ed) => !ed.institution.trim());
    if (badEdu >= 0) {
      toast.error(`Education #${badEdu + 1} requires Institution`);
      return;
    }
    const badCert = state.certificates.findIndex((ct) => !ct.title.trim() || !ct.issuer.trim());
    if (badCert >= 0) {
      toast.error(`Certificate #${badCert + 1} requires Title and Issuer`);
      return;
    }
    const badLink = state.links.findIndex((lk) => !lk.url.trim());
    if (badLink >= 0) {
      toast.error(`Social Link #${badLink + 1} requires a valid URL`);
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/portal/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: state.name,
          role_title: state.role_title,
          focus_area: state.focus_area,
          location: state.location,
          bio: state.bio,
          skills: state.skills,
          avatar_media_id: state.avatar_media?.id || 0,
          cv_media_id: state.cv_media?.id || 0,
          is_cv_public: state.is_cv_public,
          experiences: state.experiences.map((ex, i) => ({
            ...ex,
            start_date: ex.start_date ? ex.start_date.slice(0, 10) : null,
            end_date: ex.is_current || !ex.end_date ? null : ex.end_date.slice(0, 10),
            sort_order: i,
          })),
          educations: state.educations.map((ed, i) => ({
            ...ed,
            start_year: Number(ed.start_year) || new Date().getFullYear(),
            end_year: ed.end_year ? Number(ed.end_year) : null,
            sort_order: i,
          })),
          certificates: state.certificates.map((ct, i) => ({
            ...ct,
            issued_at: ct.issued_at ? ct.issued_at.slice(0, 10) : null,
            expires_at: ct.expires_at ? ct.expires_at.slice(0, 10) : null,
            media_id: ct.media_id || null,
            sort_order: i,
          })),
          links: state.links.map((lk, i) => ({ ...lk, sort_order: i })),
        }),
      });
      toast.success("Profile updated and synced to your public page");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow-label mb-1 block">Public Identity</span>
          <h1 className="font-serif text-3xl text-[#1D2023]">My Profile</h1>
        </div>
        <div className="flex items-center gap-2">
          {slug && (
            <Link href={`/team/${slug}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D0C5] bg-white px-4 py-2 text-xs font-medium hover:border-[#1D2023]">
              Preview Public Profile <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <Button type="submit" variant="accent" disabled={saving || loading}>
            {saving ? "Saving..." : "Save Profile"}
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6">
        {loading ? (
          <p className="py-10 text-center text-sm text-[#5A6068]">Loading your profile...</p>
        ) : (
          <MemberProfileEditor state={state} onChange={setState} mediaEndpoint="/api/portal/media" />
        )}
      </div>
    </form>
  );
}
