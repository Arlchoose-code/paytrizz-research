"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Trash2, Users } from "lucide-react";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type { Contributor, TeamMember } from "@/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface ContributorsPickerProps {
  value: Contributor[];
  onChange: (next: Contributor[]) => void;
  label?: string;
  endpoint?: string;
  defaultRole?: string;
}

export function ContributorsPicker({
  value,
  onChange,
  label = "Assigned Contributors",
  endpoint = "/api/admin/team?per_page=100",
  defaultRole = "Contributor",
}: ContributorsPickerProps) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [lastAddedMemberId, setLastAddedMemberId] = useState<number | null>(null);
  const roleInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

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

  useEffect(() => {
    if (lastAddedMemberId === null) return;
    const input = roleInputRefs.current[lastAddedMemberId];
    if (input) {
      input.focus();
      input.select();
      setLastAddedMemberId(null);
    }
  }, [lastAddedMemberId, value]);

  const availableMembers = members.filter(
    (m) => !value.some((c) => c.member_id === m.id)
  );

  const handleSelectMember = (rawId: string) => {
    const id = Number(rawId);
    if (!id) {
      setSelectedId("");
      return;
    }
    if (value.some((c) => c.member_id === id)) {
      setSelectedId("");
      return;
    }
    const member = members.find((m) => m.id === id);
    onChange([
      ...value,
      {
        member_id: id,
        role_label: defaultRole.trim() || "Contributor",
        sort_order: value.length + 1,
        member,
      },
    ]);
    setSelectedId("");
    setLastAddedMemberId(id);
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
    <div className="space-y-3 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#1D2023] shrink-0" />
          <span className="font-mono text-xs uppercase tracking-wider font-semibold text-[#1D2023]">
            {label} ({value.length})
          </span>
        </div>
        <span className="text-[11px] text-[#5A6068]">
          Instant assign on select
        </span>
      </div>

      <div className="space-y-1.5 min-w-0">
        <select
          value={selectedId}
          disabled={availableMembers.length === 0 && members.length > 0}
          onChange={(e) => handleSelectMember(e.target.value)}
          aria-label="Select team member to assign"
          className="h-10 w-full min-w-0 rounded-lg border border-[#D4D0C5] bg-white px-3 text-sm text-[#1D2023] disabled:opacity-60"
        >
          <option value="">
            {availableMembers.length === 0 && members.length > 0
              ? "All team members assigned"
              : "Select team member to assign..."}
          </option>
          {availableMembers.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
              {m.role_title ? ` (${m.role_title})` : ""}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-[#5A6068]">
          Select a team member to assign them immediately, then edit their role inline.
        </p>
      </div>

      {value.length === 0 ? (
        <p className="text-xs text-[#5A6068] italic">
          No team members assigned yet. Assigned contributors automatically display this item on their public profile.
        </p>
      ) : (
        <ul className="space-y-2 min-w-0">
          {value.map((c, idx) => {
            const m = c.member || members.find((item) => item.id === c.member_id);
            return (
              <li
                key={c.member_id}
                className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[#E5E2D9] bg-white px-3 py-2.5 min-w-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-[#1D2023] truncate">
                    {m?.name || `Member #${c.member_id}`}
                  </div>
                  {m?.role_title && (
                    <div className="text-xs text-[#5A6068] truncate">{m.role_title}</div>
                  )}
                </div>
                <div className="flex items-center gap-2 min-w-0 sm:shrink-0">
                  <Input
                    ref={(el) => {
                      roleInputRefs.current[c.member_id] = el;
                    }}
                    value={c.role_label}
                    onChange={(e) => updateRole(idx, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.code === "Enter") {
                        e.preventDefault();
                        e.stopPropagation();
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder="Role label"
                    aria-label={`Role for ${m?.name || `Member #${c.member_id}`}`}
                    className="flex-1 min-w-0 sm:w-44 h-8 text-xs"
                  />
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      title="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => move(idx, 1)}
                      disabled={idx === value.length - 1}
                      title="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => removeAt(idx)}
                      title="Remove"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
