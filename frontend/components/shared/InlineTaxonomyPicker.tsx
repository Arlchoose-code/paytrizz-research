"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Plus, X, Trash2, Check } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/card";
import type { Category, Tag } from "@/types";

interface InlineTaxonomyPickerProps {
  scope: "model" | "work" | "research" | "newsroom";
  mode: "admin" | "portal";
  categoryId: string | number;
  onCategoryChange: (id: string) => void;
  selectedTagIds: number[];
  onTagsChange: (ids: number[]) => void;
}

export function InlineTaxonomyPicker({
  scope,
  mode,
  categoryId,
  onCategoryChange,
  selectedTagIds,
  onTagsChange,
}: InlineTaxonomyPickerProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [addingCat, setAddingCat] = useState(false);
  const [managingCats, setManagingCats] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newTagName, setNewTagName] = useState("");
  const [tagSearch, setTagSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const loadTaxonomies = useCallback(async () => {
    try {
      const [cRes, tRes] = await Promise.all([
        apiFetch<Category[]>(`/api/categories?scope=${scope}`).catch(() => null),
        apiFetch<Tag[]>(mode === "admin" ? "/api/admin/tags" : "/api/portal/tags").catch(() => null),
      ]);
      if (cRes?.data) setCategories(cRes.data);
      if (tRes?.data) setTags(tRes.data);
    } catch {
      // ignore transient errors
    }
  }, [scope, mode]);

  useEffect(() => {
    loadTaxonomies();
  }, [loadTaxonomies]);

  const handleAddCategory = async () => {
    const clean = newCatName.trim();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await apiFetch<Category>("/api/admin/categories", {
        method: "POST",
        body: JSON.stringify({ scope, name: clean, sort_order: categories.length }),
      });
      if (res.data) {
        setCategories((prev) => [...prev, res.data!]);
        onCategoryChange(String(res.data.id));
      }
      setNewCatName("");
      setAddingCat(false);
      toast.success("Category added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to add category");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await apiFetch(`/api/admin/categories/${id}`, { method: "DELETE" });
      setCategories((prev) => prev.filter((c) => c.id !== id));
      if (String(categoryId) === String(id)) onCategoryChange("");
      toast.success("Category deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete category");
    }
  };

  const handleAddTag = async () => {
    const clean = newTagName.trim();
    if (!clean) return;
    setBusy(true);
    try {
      const endpoint = mode === "admin" ? "/api/admin/tags" : "/api/portal/tags";
      const res = await apiFetch<Tag>(endpoint, {
        method: "POST",
        body: JSON.stringify({ name: clean }),
      });
      if (res.data) {
        setTags((prev) =>
          prev.some((t) => t.id === res.data!.id) ? prev : [...prev, res.data!]
        );
        if (!selectedTagIds.includes(res.data.id)) {
          onTagsChange([...selectedTagIds, res.data.id]);
        }
      }
      setNewTagName("");
      toast.success("Tag ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create tag");
    } finally {
      setBusy(false);
    }
  };

  const toggleTag = (id: number) => {
    if (selectedTagIds.includes(id)) {
      onTagsChange(selectedTagIds.filter((t) => t !== id));
    } else {
      onTagsChange([...selectedTagIds, id]);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs uppercase tracking-wider text-[#5A6068]">Category</Label>
          {mode === "admin" && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddingCat((v) => !v);
                  setManagingCats(false);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D2023] hover:underline"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
              {categories.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setManagingCats((v) => !v);
                    setAddingCat(false);
                  }}
                  className="text-[11px] text-[#5A6068] hover:text-[#1D2023] hover:underline"
                >
                  {managingCats ? "Done" : "Manage"}
                </button>
              )}
            </div>
          )}
        </div>

        <select
          className="h-10 w-full rounded-md border border-[#D4D0C5] bg-white px-3 text-sm text-[#1D2023]"
          value={String(categoryId || "")}
          onChange={(e) => onCategoryChange(e.target.value)}
        >
          <option value="">None (Uncategorized)</option>
          {categories.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>

        {addingCat && mode === "admin" && (
          <div className="flex items-center gap-2 pt-1">
            <Input
              placeholder="New category name"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddCategory();
                }
              }}
              className="h-9 bg-white"
            />
            <Button type="button" size="sm" onClick={handleAddCategory} disabled={busy || !newCatName.trim()}>
              <Check className="h-3.5 w-3.5" /> Save
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAddingCat(false)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        {managingCats && mode === "admin" && (
          <div className="space-y-1.5 rounded-lg border border-[#E5E2D9] bg-white p-2.5">
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between text-xs">
                <span className="text-[#1D2023]">{c.name}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(c.id)}
                  className="text-red-600 hover:text-red-800 p-1"
                  aria-label={`Delete ${c.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-[#E5E2D9] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-xs uppercase tracking-wider text-[#5A6068]">
            Tags ({selectedTagIds.length} selected / {tags.length} total)
          </Label>
          {tags.length > 8 && (
            <Input
              placeholder="Search tags..."
              value={tagSearch}
              onChange={(e) => setTagSearch(e.target.value)}
              className="h-7 w-44 bg-white text-xs"
            />
          )}
        </div>

        {/* Selected Tags pinned on top */}
        {selectedTagIds.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pb-1">
            {tags
              .filter((t) => selectedTagIds.includes(t.id))
              .map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTag(t.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#1D2023] bg-[#1D2023] px-2.5 py-1 text-xs font-medium text-[#FCCF00] cursor-pointer"
                >
                  <Check className="h-3 w-3" />
                  {t.name}
                  <X className="h-3 w-3 opacity-80" />
                </button>
              ))}
          </div>
        )}

        {/* Scrollable available tags list */}
        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
          {tags.length === 0 ? (
            <span className="text-xs text-[#8A8F98]">No tags yet. Add one below.</span>
          ) : (() => {
            const q = tagSearch.trim().toLowerCase();
            const avail = tags.filter(
              (t) => !selectedTagIds.includes(t.id) && (!q || t.name.toLowerCase().includes(q))
            );
            if (avail.length === 0 && q) {
              return <span className="text-xs text-[#8A8F98]">No matching tags.</span>;
            }
            return avail.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleTag(t.id)}
                className="inline-flex items-center gap-1 rounded-full border border-[#D4D0C5] bg-white px-2.5 py-1 text-xs text-[#5A6068] hover:border-[#1D2023] hover:text-[#1D2023] transition-colors cursor-pointer"
              >
                {t.name}
              </button>
            ));
          })()}
        </div>
        <div className="flex items-center gap-2 pt-1">
          <Input
            placeholder="Add new tag (press Enter)"
            value={newTagName}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddTag();
              }
            }}
            className="h-9 bg-white"
          />
          <Button type="button" size="sm" variant="outline" onClick={handleAddTag} disabled={busy || !newTagName.trim()}>
            <Plus className="h-3.5 w-3.5" /> Add Tag
          </Button>
        </div>
      </div>
    </div>
  );
}
