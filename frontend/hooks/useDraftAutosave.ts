"use client";

import { useEffect, useRef } from "react";

export function useDraftAutosave<T>({
  storageKey,
  enabled,
  dirty,
  data,
}: {
  storageKey: string;
  enabled: boolean;
  dirty: boolean;
  data: T;
}) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Warn user before closing/reloading tab with unsaved edits
  useEffect(() => {
    if (!enabled || !dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [enabled, dirty]);

  // Debounced autosave to localStorage
  useEffect(() => {
    if (!enabled || !dirty) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ data, savedAt: Date.now() }));
      } catch {
        // ignore quota errors
      }
    }, 800);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [storageKey, enabled, dirty, data]);
}

export function loadDraftAutosave<T>(storageKey: string): { data: T; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T; savedAt: number };
    return parsed && typeof parsed === "object" && "data" in parsed ? parsed : null;
  } catch {
    return null;
  }
}

export function clearDraftAutosave(storageKey: string) {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // ignore
  }
}
