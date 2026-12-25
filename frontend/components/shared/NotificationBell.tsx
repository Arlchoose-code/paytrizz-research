"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { apiFetch } from "@/lib/api/client";
import type { NotificationItem } from "@/types";
import { formatDateTime } from "@/lib/utils/format";

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  const loadCount = useCallback(async () => {
    try {
      const res = await apiFetch<{ unread_count: number }>("/api/notifications/unread-count");
      setUnread(res.data?.unread_count || 0);
    } catch {
      // ignore
    }
  }, []);

  const loadList = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: NotificationItem[]; unread_count: number }>("/api/notifications");
      setItems(res.data?.items || []);
      setUnread(res.data?.unread_count || 0);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadCount();
    const id = setInterval(() => {
      void loadCount();
    }, 30000);
    return () => clearInterval(id);
  }, [loadCount]);

  useEffect(() => {
    if (open) void loadList();
  }, [open, loadList]);

  const markRead = async (n: NotificationItem) => {
    if (!n.is_read) {
      await apiFetch(`/api/notifications/${n.id}/read`, { method: "PUT" }).catch(() => {});
      setItems((prev) => prev.map((it) => (it.id === n.id ? { ...it, is_read: true } : it)));
      setUnread((c) => Math.max(0, c - 1));
    }
    setOpen(false);
    if (n.link_url) router.push(n.link_url);
  };

  const markAllRead = async () => {
    await apiFetch("/api/notifications/read-all", { method: "POST" }).catch(() => {});
    setItems((prev) => prev.map((it) => ({ ...it, is_read: true })));
    setUnread(0);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4D0C5] bg-white text-[#1D2023] hover:border-[#1D2023] transition-colors cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FCCF00] px-1 font-mono text-[10px] font-bold text-[#1D2023]">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-40 w-[min(20rem,calc(100vw-1.5rem))] sm:w-96 overflow-hidden rounded-2xl border border-[#D4D0C5] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5E2D9] bg-[#FAFAF7] px-4 py-2.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#1D2023] font-semibold">
                Notifications
              </span>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A6068] hover:text-[#1D2023] cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#F0EDE6]">
              {items.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#5A6068]">No notifications yet.</div>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markRead(n)}
                    className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                      n.is_read ? "bg-white hover:bg-[#FAFAF7]" : "bg-[#FFFDF0] hover:bg-[#FFF5C2]/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1D2023]">{n.title}</span>
                      {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#FCCF00] shrink-0 mt-1" />}
                    </div>
                    {n.body && <p className="text-xs text-[#5A6068] mt-0.5 line-clamp-2">{n.body}</p>}
                    <div className="font-mono text-[10px] text-[#8E939A] mt-1">{formatDateTime(n.created_at)}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
