"use client";

import React, { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, Users } from "lucide-react";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { Contributor, TeamMember } from "@/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface ContributorsPickerProps {
  value: Contributor[];
  onChange: (next: Contributor[]) => void;
  label?: string;
  endpoint?: string;
}

export function ContributorsPicker({
  value,
  onChange,
  label = "Assigned Contributors",
  endpoint = "/api/admin/team?per_page=100",
}: ContributorsPickerProps) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [roleLabel, setRoleLabel] = useState("Lead Researcher");

  useEffect(() => {
    apiFetch(endpoint)
      .then((res) => setMembers(unwrapList<TeamMember>(res.data)))
      .catch(() => {
        if (endpoint !== "/api/team?per_page=100") {
          apiFetch("/api/team?per_page=100")
            .then((res) => setMembers(unwrapList<TeamMember>(res.data)))
            .catch(() => {});
        }
      });
  }, [endpoint]);

  const addContributor = () => {
    const id = Number(selectedId);
    if (!id) return;
    if (value.some((c) => c.member_id === id)) return;
    const member = members.find((m) => m.id === id);
    onChange([
      ...value,
      {
        member_id: id,
        role_label: roleLabel.trim() || "Contributor",
        sort_order: value.length + 1,
        member,
      },
    ]);
    setSelectedId("");
  };

  const removeAt = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx).map((c, i) => ({ ...c, sort_order: i + 1 })));
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= value.length) return;
    const copy = [...value];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChange(copy.map((c, i) => ({ ...c, sort_order: i + 1 })));
  };

  const updateRole = (idx: number, role: string) => {
    const copy = [...value];
    copy[idx] = { ...copy[idx], role_label: role };
    onChange(copy);
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4">
      <div className="flex items-center gap-2">
        <Users className="h-4 w-4 text-[#1D2023]" />
        <span className="font-mono text-xs uppercase tracking-wider font-semibold text-[#1D2023]">
          {label} ({value.length})
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="sm:col-span-6 h-10 rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm text-[#1D2023]"
        >
          <option value="">Select team member…</option>
          {members
            .filter((m) => !value.some((c) => c.member_id === m.id))
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}{m.role_title ? ` (${m.role_title})` : ""}
              </option>
            ))}
        </select>
        <Input
          value={roleLabel}
          onChange={(e) => setRoleLabel(e.target.value)}
          placeholder="Role (e.g. Lead Architect)"
          className="sm:col-span-4"
        />
        <Button type="button" variant="accent" onClick={addContributor} className="sm:col-span-2">
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      {value.length === 0 ? (
        <p className="text-xs text-[#5A6068] italic">
          No team members assigned yet. Assigned contributors automatically display this item on their public profile.
        </p>
      ) : (
        <ul className="space-y-2">
          {value.map((c, idx) => {
            const m = c.member || members.find((item) => item.id === c.member_id);
            return (
              <li
                key={c.member_id}
                className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[#E5E2D9] bg-white px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-[#1D2023] truncate">
                    {m?.name || `Member #${c.member_id}`}
                  </div>
                  {m?.role_title && <div className="text-xs text-[#5A6068] truncate">{m.role_title}</div>}
                </div>
                <Input
                  value={c.role_label}
                  onChange={(e) => updateRole(idx, e.target.value)}
                  placeholder="Role label"
                  className="sm:w-48 h-8 text-xs"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <Button type="button" size="icon" variant="ghost" onClick={() => move(idx, -1)} disabled={idx === 0} title="Move up">
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => move(idx, 1)} disabled={idx === value.length - 1} title="Move down">
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => removeAt(idx)} title="Remove">
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
