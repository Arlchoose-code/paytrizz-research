"use client";

import React, { useMemo, useRef, useState } from "react";
import { Plus, Search, Trash2, X } from "lucide-react";
import type {
  MediaAsset,
  MemberCertificate,
  MemberEducation,
  MemberExperience,
  MemberLink,
} from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/card";
import { RichTextEditor } from "./RichTextEditor";
import { ImagePickerDialog } from "./ImagePickerDialog";
import { SocialIcon, SOCIAL_PLATFORMS } from "./SocialIcon";
import { Pagination } from "./Pagination";
import { formatExperienceDuration, toDateInputValue } from "@/lib/utils/format";

const EXP_PER_PAGE = 5;
const CERT_PER_PAGE = 5;

export interface ProfileEditorState {
  name: string;
  role_title: string;
  focus_area: string;
  location: string;
  bio: string;
  skills: string[];
  avatar_media: MediaAsset | null;
  cv_media: MediaAsset | null;
  is_cv_public: boolean;
  experiences: MemberExperience[];
  educations: MemberEducation[];
  certificates: MemberCertificate[];
  links: MemberLink[];
}

interface MemberProfileEditorProps {
  state: ProfileEditorState;
  onChange: (next: ProfileEditorState) => void;
  mediaEndpoint: string;
}

export function MemberProfileEditor({
  state,
  onChange,
  mediaEndpoint,
}: MemberProfileEditorProps) {
  const expTopRef = useRef<HTMLDivElement | null>(null);
  const certTopRef = useRef<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<"about" | "experience" | "education" | "certificates" | "links">("about");
  const [skillInput, setSkillInput] = useState("");
  const [expSearch, setExpSearch] = useState("");
  const [expPage, setExpPage] = useState(1);
  const [certSearch, setCertSearch] = useState("");
  const [certIssuer, setCertIssuer] = useState("all");
  const [certPage, setCertPage] = useState(1);

  const filteredExperiences = useMemo(() => {
    const q = expSearch.trim().toLowerCase();
    return state.experiences
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => {
        if (!q) return true;
        return (
          (item.position || "").toLowerCase().includes(q) ||
          (item.company || "").toLowerCase().includes(q) ||
          (item.location || "").toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q)
        );
      });
  }, [state.experiences, expSearch]);

  const expLastPage = Math.max(1, Math.ceil(filteredExperiences.length / EXP_PER_PAGE));
  const safeExpPage = Math.min(expPage, expLastPage);
  const visibleExperiences = filteredExperiences.slice(
    (safeExpPage - 1) * EXP_PER_PAGE,
    safeExpPage * EXP_PER_PAGE
  );

  const certIssuers = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of state.certificates) {
      const name = (c.issuer || "").trim();
      if (!name) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [state.certificates]);

  const filteredCerts = useMemo(() => {
    const q = certSearch.trim().toLowerCase();
    return state.certificates
      .map((item, origIdx) => ({ item, origIdx }))
      .filter(({ item }) => {
        if (certIssuer !== "all" && (item.issuer || "").trim() !== certIssuer) return false;
        if (!q) return true;
        return (
          (item.title || "").toLowerCase().includes(q) ||
          (item.issuer || "").toLowerCase().includes(q)
        );
      });
  }, [state.certificates, certIssuer, certSearch]);

  const certLastPage = Math.max(1, Math.ceil(filteredCerts.length / CERT_PER_PAGE));
  const safeCertPage = Math.min(certPage, certLastPage);
  const visibleCerts = filteredCerts.slice(
    (safeCertPage - 1) * CERT_PER_PAGE,
    safeCertPage * CERT_PER_PAGE
  );

  const addSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (state.skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkillInput("");
      return;
    }
    onChange({ ...state, skills: [...state.skills, clean] });
    setSkillInput("");
  };

  const removeSkill = (idx: number) => {
    onChange({ ...state, skills: state.skills.filter((_, i) => i !== idx) });
  };

  const updateExp = (idx: number, patch: Partial<MemberExperience>) => {
    const copy = [...state.experiences];
    copy[idx] = { ...copy[idx], ...patch };
    onChange({ ...state, experiences: copy });
  };

  const updateEdu = (idx: number, patch: Partial<MemberEducation>) => {
    const copy = [...state.educations];
    copy[idx] = { ...copy[idx], ...patch };
    onChange({ ...state, educations: copy });
  };

  const updateCert = (idx: number, patch: Partial<MemberCertificate>) => {
    const copy = [...state.certificates];
    copy[idx] = { ...copy[idx], ...patch };
    onChange({ ...state, certificates: copy });
  };

  const updateLink = (idx: number, patch: Partial<MemberLink>) => {
    const copy = [...state.links];
    copy[idx] = { ...copy[idx], ...patch };
    onChange({ ...state, links: copy });
  };

  const tabs: Array<{ key: typeof tab; label: string }> = [
    { key: "about", label: "Photo, About & Skills" },
    { key: "experience", label: `Experience (${state.experiences.length})` },
    { key: "education", label: `Education (${state.educations.length})` },
    { key: "certificates", label: `Certificates (${state.certificates.length})` },
    { key: "links", label: `Social Links (${state.links.length})` },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5 border-b border-[#E5E2D9] pb-3">
        {tabs.map((t) => (
          <Button
            key={t.key}
            type="button"
            size="sm"
            variant={tab === t.key ? "default" : "outline"}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {tab === "about" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label>Profile Photo</Label>
              <ImagePickerDialog
                label="Profile Photo"
                endpoint={mediaEndpoint}
                module="team"
                cropPreset="avatar"
                mediaId={state.avatar_media?.id || null}
                previewUrl={
                  state.avatar_media?.path_thumb ||
                  state.avatar_media?.path_medium ||
                  state.avatar_media?.path_original
                }
                onChange={(media) => onChange({ ...state, avatar_media: media })}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>CV / Resume (PDF)</Label>
                <label className="inline-flex items-center gap-2 text-xs text-[#5A6068]">
                  Public CV
                  <Switch
                    checked={state.is_cv_public}
                    onCheckedChange={(v) => onChange({ ...state, is_cv_public: v })}
                  />
                </label>
              </div>
              <ImagePickerDialog
                label="CV PDF"
                endpoint={mediaEndpoint}
                module="team"
                kind="document"
                visibility={state.is_cv_public ? "public" : "private"}
                mediaId={state.cv_media?.id || null}
                previewUrl={state.cv_media?.path_original || null}
                fileName={state.cv_media?.original_name || null}
                onChange={(media) => onChange({ ...state, cv_media: media })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                required
                value={state.name}
                onChange={(e) => onChange({ ...state, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role Title</Label>
              <Input
                value={state.role_title}
                onChange={(e) => onChange({ ...state, role_title: e.target.value })}
                placeholder="e.g. Founder & Lead Researcher"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Focus Area</Label>
              <Input
                value={state.focus_area}
                onChange={(e) => onChange({ ...state, focus_area: e.target.value })}
                placeholder="e.g. AI Models, Systems Architecture"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Input
                value={state.location}
                onChange={(e) => onChange({ ...state, location: e.target.value })}
                placeholder="e.g. Jakarta, Indonesia"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Skills & Expertise</Label>
            <div className="flex gap-2">
              <Input
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                placeholder="Type a skill (e.g. Go, PyTorch, Next.js) and press Enter"
              />
              <Button type="button" variant="accent" onClick={addSkill}>
                <Plus className="h-4 w-4" /> Add
              </Button>
            </div>
            {state.skills.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {state.skills.map((skill, idx) => (
                  <span
                    key={`${skill}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D0C5] bg-[#FAFAF7] px-3 py-1 font-mono text-xs text-[#1D2023]"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => removeSkill(idx)}
                      aria-label={`Remove ${skill}`}
                      className="text-[#5A6068] hover:text-red-600 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>About / Bio (Rich Text Editor)</Label>
            <RichTextEditor
              value={state.bio}
              onChange={(html) => onChange({ ...state, bio: html })}
              minHeight={180}
              placeholder="Write about your background, research focus, and work..."
            />
          </div>
        </div>
      )}

      {tab === "experience" && (
        <div ref={expTopRef} className="scroll-mt-24 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {state.experiences.length > 0 ? (
              <div className="relative w-full sm:w-72">
                <Search className="h-3.5 w-3.5 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={expSearch}
                  onChange={(e) => {
                    setExpSearch(e.target.value);
                    setExpPage(1);
                  }}
                  placeholder="Search role, company, location..."
                  className="h-9 pl-8 text-xs"
                />
              </div>
            ) : (
              <p className="text-xs text-[#5A6068]">Duration is automatically calculated on your public profile.</p>
            )}
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={() => {
                const nextLen = state.experiences.length + 1;
                onChange({
                  ...state,
                  experiences: [
                    ...state.experiences,
                    {
                      company: "",
                      position: "",
                      location: "",
                      start_date: "",
                      end_date: "",
                      is_current: true,
                      description: "",
                      sort_order: state.experiences.length,
                    },
                  ],
                });
                setExpSearch("");
                setExpPage(Math.ceil(nextLen / EXP_PER_PAGE));
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Experience
            </Button>
          </div>
          {state.experiences.length === 0 ? (
            <p className="text-sm text-[#5A6068] py-4 text-center border border-dashed border-[#D4D0C5] rounded-xl">
              No experience added yet.
            </p>
          ) : visibleExperiences.length === 0 ? (
            <p className="text-sm text-[#5A6068] py-6 text-center border border-dashed border-[#D4D0C5] rounded-xl">
              No experience entries match your search.
            </p>
          ) : (
            visibleExperiences.map(({ item: exp, origIdx: idx }) => {
              const dur = formatExperienceDuration(exp.start_date, exp.end_date, exp.is_current);
              return (
                <div key={exp.id || `exp-${idx}`} className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase text-[#5A6068]">
                      Experience #{idx + 1}{dur ? ` · ${dur}` : ""}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => onChange({ ...state, experiences: state.experiences.filter((_, i) => i !== idx) })}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Position / Role *</Label>
                      <Input required value={exp.position} onChange={(e) => updateExp(idx, { position: e.target.value })} placeholder="e.g. Senior Backend Engineer" />
                    </div>
                    <div className="space-y-1">
                      <Label>Company *</Label>
                      <Input required value={exp.company} onChange={(e) => updateExp(idx, { company: e.target.value })} placeholder="e.g. PayTrizz Research" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label>Location</Label>
                      <Input value={exp.location || ""} onChange={(e) => updateExp(idx, { location: e.target.value })} placeholder="Jakarta / Remote" />
                    </div>
                    <div className="space-y-1">
                      <Label>Start Date</Label>
                      <Input type="date" value={toDateInputValue(exp.start_date)} onChange={(e) => updateExp(idx, { start_date: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label>End Date</Label>
                      <Input
                        type="date"
                        disabled={exp.is_current}
                        value={exp.is_current ? "" : toDateInputValue(exp.end_date)}
                        onChange={(e) => updateExp(idx, { end_date: e.target.value })}
                      />
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-[#2A2E33] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exp.is_current}
                      onChange={(e) => updateExp(idx, { is_current: e.target.checked, end_date: e.target.checked ? "" : exp.end_date })}
                    />
                    Currently working here
                  </label>
                  <div className="space-y-1">
                    <Label>Description</Label>
                    <Textarea rows={2} value={exp.description || ""} onChange={(e) => updateExp(idx, { description: e.target.value })} placeholder="Key achievements and scope..." />
                  </div>
                </div>
              );
            })
          )}
          {filteredExperiences.length > EXP_PER_PAGE && (
            <Pagination
              currentPage={safeExpPage}
              lastPage={expLastPage}
              total={filteredExperiences.length}
              perPage={EXP_PER_PAGE}
              onPageChange={setExpPage}
              scrollTargetRef={expTopRef}
            />
          )}
        </div>
      )}

      {tab === "education" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={() =>
                onChange({
                  ...state,
                  educations: [
                    ...state.educations,
                    {
                      institution: "",
                      degree: "",
                      field_of_study: "",
                      start_year: new Date().getFullYear(),
                      end_year: null,
                      description: "",
                      sort_order: state.educations.length,
                    },
                  ],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Education
            </Button>
          </div>
          {state.educations.length === 0 ? (
            <p className="text-sm text-[#5A6068] py-4 text-center border border-dashed border-[#D4D0C5] rounded-xl">
              No education records added yet.
            </p>
          ) : (
            state.educations.map((ed, idx) => (
              <div key={idx} className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase text-[#5A6068]">Education #{idx + 1}</span>
                  <Button type="button" size="icon" variant="ghost" onClick={() => onChange({ ...state, educations: state.educations.filter((_, i) => i !== idx) })}>
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Institution *</Label><Input required value={ed.institution} onChange={(e) => updateEdu(idx, { institution: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Degree</Label><Input value={ed.degree || ""} onChange={(e) => updateEdu(idx, { degree: e.target.value })} placeholder="B.Sc / M.Sc" /></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label>Field of Study</Label><Input value={ed.field_of_study || ""} onChange={(e) => updateEdu(idx, { field_of_study: e.target.value })} placeholder="Computer Science" /></div>
                  <div className="space-y-1"><Label>Start Year</Label><Input type="number" value={ed.start_year || ""} onChange={(e) => updateEdu(idx, { start_year: Number(e.target.value) })} /></div>
                  <div className="space-y-1"><Label>End Year</Label><Input type="number" value={ed.end_year ?? ""} onChange={(e) => updateEdu(idx, { end_year: e.target.value ? Number(e.target.value) : null })} placeholder="Blank if ongoing" /></div>
                </div>
                <Textarea rows={2} value={ed.description || ""} onChange={(e) => updateEdu(idx, { description: e.target.value })} placeholder="Notes or thesis..." />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "certificates" && (
        <div ref={certTopRef} className="scroll-mt-24 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {state.certificates.length > 0 ? (
              <div className="flex flex-col sm:flex-row gap-2 flex-1">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="h-3.5 w-3.5 text-[#8E939A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={certSearch}
                    onChange={(e) => {
                      setCertSearch(e.target.value);
                      setCertPage(1);
                    }}
                    placeholder="Search title or issuer..."
                    className="h-9 pl-8 text-xs"
                  />
                </div>
                {certIssuers.length > 1 && (
                  <select
                    value={certIssuer}
                    onChange={(e) => {
                      setCertIssuer(e.target.value);
                      setCertPage(1);
                    }}
                    className="h-9 rounded-md border border-[#D4D0C5] bg-white px-2.5 text-xs text-[#1D2023]"
                  >
                    <option value="all">All Issuers ({state.certificates.length})</option>
                    {certIssuers.map(([name, count]) => (
                      <option key={name} value={name}>
                        {name} ({count})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div />
            )}
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={() => {
                const nextLen = state.certificates.length + 1;
                onChange({
                  ...state,
                  certificates: [
                    ...state.certificates,
                    { title: "", issuer: "", issued_at: "", credential_url: "", sort_order: state.certificates.length },
                  ],
                });
                setCertSearch("");
                setCertIssuer("all");
                setCertPage(Math.ceil(nextLen / CERT_PER_PAGE));
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Certificate
            </Button>
          </div>
          {state.certificates.length === 0 ? (
            <p className="text-sm text-[#5A6068] py-4 text-center border border-dashed border-[#D4D0C5] rounded-xl">
              No certificates added yet.
            </p>
          ) : visibleCerts.length === 0 ? (
            <p className="text-sm text-[#5A6068] py-6 text-center border border-dashed border-[#D4D0C5] rounded-xl">
              No certificates match your current filter.
            </p>
          ) : (
            visibleCerts.map(({ item: cert, origIdx: idx }) => (
              <div key={cert.id || `cert-${idx}`} className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase text-[#5A6068]">Certificate #{idx + 1}</span>
                  <Button type="button" size="icon" variant="ghost" onClick={() => onChange({ ...state, certificates: state.certificates.filter((_, i) => i !== idx) })}>
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </Button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Title *</Label><Input required value={cert.title} onChange={(e) => updateCert(idx, { title: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Issuer *</Label><Input required value={cert.issuer} onChange={(e) => updateCert(idx, { issuer: e.target.value })} /></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1"><Label>Issued Date</Label><Input type="date" value={toDateInputValue(cert.issued_at)} onChange={(e) => updateCert(idx, { issued_at: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Expires Date</Label><Input type="date" value={toDateInputValue(cert.expires_at)} onChange={(e) => updateCert(idx, { expires_at: e.target.value })} /></div>
                  <div className="space-y-1"><Label>Credential URL</Label><Input type="url" value={cert.credential_url || ""} onChange={(e) => updateCert(idx, { credential_url: e.target.value })} placeholder="https://..." /></div>
                </div>
                <div className="space-y-1">
                  <Label>Certificate File (Optional Image/PDF)</Label>
                  <ImagePickerDialog
                    label="Certificate Attachment"
                    endpoint={mediaEndpoint}
                    module="certificate"
                    cropPreset="certificate"
                    kind="any"
                    mediaId={cert.media_id || null}
                    previewUrl={cert.media?.path_thumb || cert.media?.path_medium || cert.media?.path_original}
                    fileName={cert.media?.original_name || null}
                    onChange={(media) => updateCert(idx, { media_id: media?.id || null, media })}
                  />
                </div>
              </div>
            ))
          )}
          {filteredCerts.length > CERT_PER_PAGE && (
            <Pagination
              currentPage={safeCertPage}
              lastPage={certLastPage}
              total={filteredCerts.length}
              perPage={CERT_PER_PAGE}
              onPageChange={setCertPage}
              scrollTargetRef={certTopRef}
            />
          )}
        </div>
      )}

      {tab === "links" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={() =>
                onChange({
                  ...state,
                  links: [...state.links, { platform: "github", label: "GitHub", url: "", sort_order: state.links.length }],
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Social Link
            </Button>
          </div>
          {state.links.length === 0 ? (
            <p className="text-sm text-[#5A6068] py-4 text-center border border-dashed border-[#D4D0C5] rounded-xl">
              No social media or website links yet.
            </p>
          ) : (
            state.links.map((lk, idx) => (
              <div key={idx} className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-3 space-y-1">
                  <Label>Platform</Label>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4D0C5] bg-white text-[#1D2023]">
                      <SocialIcon platform={lk.platform} className="h-4 w-4" />
                    </span>
                    <select
                      value={lk.platform}
                      onChange={(e) => updateLink(idx, { platform: e.target.value })}
                      className="flex h-10 w-full rounded-lg border border-[#D4D0C5] bg-white px-2 text-sm"
                    >
                      {SOCIAL_PLATFORMS.map((p) => (
                        <option key={p.value} value={p.value}>{p.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <Label>Label</Label>
                  <Input value={lk.label || ""} onChange={(e) => updateLink(idx, { label: e.target.value })} placeholder="GitHub" />
                </div>
                <div className="sm:col-span-5 space-y-1">
                  <Label>URL *</Label>
                  <Input required type="url" value={lk.url} onChange={(e) => updateLink(idx, { url: e.target.value })} placeholder="https://github.com/username" />
                </div>
                <Button type="button" size="icon" variant="ghost" className="sm:col-span-1" onClick={() => onChange({ ...state, links: state.links.filter((_, i) => i !== idx) })}>
                  <Trash2 className="h-3.5 w-3.5 text-red-600" />
                </Button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
