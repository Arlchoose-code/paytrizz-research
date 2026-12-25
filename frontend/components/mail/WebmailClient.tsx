"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Inbox,
  Star,
  Clock,
  Send,
  FileText,
  CalendarClock,
  Archive,
  Mail,
  AlertOctagon,
  Trash2,
  Plus,
  Search,
  RefreshCw,
  Settings,
  Menu,
  X,
  Paperclip,
  LogOut,
  BellOff,
  Tag as TagIcon,
  ChevronLeft,
  ChevronRight,
  MailOpen,
  Undo2,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, unwrapList } from "@/lib/api/client";
import type {
  AuthUser,
  Mailbox,
  MailFolderCounts,
  MailLabel,
  MailMessage,
  PaginatedData,
} from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MailPolicyDialog } from "@/components/shared/MailPolicyDialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ComposeDialog } from "./ComposeDialog";
import { ManageMailboxesDialog } from "./ManageMailboxesDialog";
import { LabelsDialog } from "./LabelsDialog";
import { SubscriptionsDialog } from "./SubscriptionsDialog";
import { ThreadViewer } from "./ThreadViewer";
import { formatMailDate } from "./mailUtils";

type FolderKey =
  | "inbox"
  | "starred"
  | "snoozed"
  | "sent"
  | "drafts"
  | "scheduled"
  | "archive"
  | "all_mail"
  | "spam"
  | "trash";

const FOLDERS: { key: FolderKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "inbox", label: "Inbox", icon: Inbox },
  { key: "starred", label: "Starred", icon: Star },
  { key: "snoozed", label: "Snoozed", icon: Clock },
  { key: "sent", label: "Sent", icon: Send },
  { key: "drafts", label: "Drafts", icon: FileText },
  { key: "scheduled", label: "Scheduled", icon: CalendarClock },
  { key: "archive", label: "Archive", icon: Archive },
  { key: "all_mail", label: "All Mail", icon: Mail },
  { key: "spam", label: "Spam", icon: AlertOctagon },
  { key: "trash", label: "Trash", icon: Trash2 },
];

export function WebmailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ticket = searchParams.get("ticket");

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeBoxes, setActiveBoxes] = useState<Mailbox[]>([]);
  const [deletedBoxes, setDeletedBoxes] = useState<Mailbox[]>([]);
  const [selectedBoxId, setSelectedBoxId] = useState<number>(0);

  const [folder, setFolder] = useState<FolderKey>("inbox");
  const [selectedLabelId, setSelectedLabelId] = useState<number>(0);
  const [labels, setLabels] = useState<MailLabel[]>([]);
  const [counts, setCounts] = useState<Partial<MailFolderCounts>>({});

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [totalMsgs, setTotalMsgs] = useState(0);

  const [messages, setMessages] = useState<MailMessage[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [activeMsg, setActiveMsg] = useState<MailMessage | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<MailMessage | null>(null);
  const [manageBoxesOpen, setManageBoxesOpen] = useState(false);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [subsOpen, setSubsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [acceptingPolicy, setAcceptingPolicy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const loadCountsRef = useRef<() => void>(() => {});
  const loadMessagesRef = useRef<() => void>(() => {});

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // SSO ticket exchange + auth check
  useEffect(() => {
    let active = true;
    (async () => {
      if (ticket) {
        try {
          await apiFetch("/api/auth/sso/exchange", {
            method: "POST",
            body: JSON.stringify({ ticket }),
          });
        } catch {
          // fall through to normal session check
        }
        router.replace("/webmail");
      }
      try {
        const me = await apiFetch<AuthUser>("/api/auth/me");
        if (!active) return;
        if (!me.data) throw new Error("unauth");
        if (me.data.must_change_password) {
          router.replace("/change-password");
          return;
        }
        setUser(me.data);
        setAuthReady(true);
      } catch {
        if (active) router.replace("/login?next=/webmail");
      }
    })();
    return () => {
      active = false;
    };
  }, [ticket, router]);

  const loadMailboxes = useCallback(async () => {
    try {
      const res = await apiFetch<{ active: Mailbox[]; deleted: Mailbox[] }>("/api/mail/mailboxes");
      setActiveBoxes(res.data?.active || []);
      setDeletedBoxes(res.data?.deleted || []);
    } catch {
      // handled silently
    }
  }, []);

  const loadLabels = useCallback(async () => {
    try {
      const res = await apiFetch("/api/mail/labels");
      setLabels(unwrapList<MailLabel>(res.data));
    } catch {
      setLabels([]);
    }
  }, []);

  const loadCounts = useCallback(async () => {
    try {
      const qs = selectedBoxId ? `?mailbox_id=${selectedBoxId}` : "";
      const res = await apiFetch<MailFolderCounts>(`/api/mail/counts${qs}`);
      setCounts(res.data || {});
    } catch {
      // ignore
    }
  }, [selectedBoxId]);

  const loadMessages = useCallback(async () => {
    setLoadingList(true);
    try {
      const params = new URLSearchParams();
      params.set("folder", folder);
      params.set("page", String(page));
      params.set("per_page", "25");
      if (selectedBoxId) params.set("mailbox_id", String(selectedBoxId));
      if (selectedLabelId) params.set("label_id", String(selectedLabelId));
      if (debouncedSearch) params.set("search", debouncedSearch);

      const res = await apiFetch<PaginatedData<MailMessage>>(`/api/mail/messages?${params.toString()}`);
      const list = unwrapList<MailMessage>(res.data);
      setMessages(list);
      setLastPage(res.data?.last_page || 1);
      setTotalMsgs(res.data?.total ?? list.length);
      setSelectedIds(new Set());
    } catch {
      setMessages([]);
    } finally {
      setLoadingList(false);
    }
  }, [folder, page, selectedBoxId, selectedLabelId, debouncedSearch]);

  useEffect(() => {
    if (!authReady) return;
    loadMailboxes();
    loadLabels();
  }, [authReady, loadMailboxes, loadLabels]);

  useEffect(() => {
    if (!authReady) return;
    loadCounts();
    loadMessages();
  }, [authReady, loadCounts, loadMessages]);

  useEffect(() => {
    loadCountsRef.current = loadCounts;
    loadMessagesRef.current = loadMessages;
  }, [loadCounts, loadMessages]);

  // Real-time SSE stream for new_message, message_updated, message_deleted (stable connection)
  useEffect(() => {
    if (!authReady) return;
    const es = new EventSource("/api/mail/stream");
    const refresh = () => {
      loadCountsRef.current();
      loadMessagesRef.current();
    };
    es.addEventListener("new_message", refresh);
    es.addEventListener("message_updated", refresh);
    es.addEventListener("message_deleted", refresh);
    return () => {
      es.close();
    };
  }, [authReady]);

  const openMessage = async (msg: MailMessage) => {
    if (msg.folder === "drafts" || msg.state === "draft") {
      try {
        const res = await apiFetch<MailMessage>(`/api/mail/messages/${msg.id}?mark_read=0`);
        setEditingDraft(res.data || msg);
      } catch {
        setEditingDraft(msg);
      }
      setComposeOpen(true);
      return;
    }

    try {
      const res = await apiFetch<MailMessage>(`/api/mail/messages/${msg.id}`);
      if (res.data) {
        setActiveMsg(res.data);
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, is_read: true } : m))
        );
        loadCounts();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load email");
    }
  };

  const refreshAfterAction = async (clearActive = false) => {
    loadCounts();
    loadMessages();
    if (clearActive) {
      setActiveMsg(null);
      return;
    }
    if (activeMsg) {
      try {
        const res = await apiFetch<MailMessage>(`/api/mail/messages/${activeMsg.id}?mark_read=0`);
        if (res.data) setActiveMsg(res.data);
      } catch {
        setActiveMsg(null);
      }
    }
  };

  // Gmail-style keyboard shortcuts (ignored when typing inside inputs/editors)
  useEffect(() => {
    if (!authReady) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        Boolean(target?.isContentEditable) ||
        Boolean(target?.closest(".ProseMirror"));
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditable) return;

      const key = e.key;
      if (key === "?") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (key === "c") {
        e.preventDefault();
        setEditingDraft(null);
        setComposeOpen(true);
      } else if (key === "j" && messages.length > 0) {
        e.preventDefault();
        const cur = messages.findIndex((m) => m.id === activeMsg?.id);
        const next = messages[Math.min(messages.length - 1, cur + 1)];
        if (next) void openMessage(next);
      } else if (key === "k" && messages.length > 0) {
        e.preventDefault();
        const cur = messages.findIndex((m) => m.id === activeMsg?.id);
        const prev = messages[Math.max(0, cur <= 0 ? 0 : cur - 1)];
        if (prev) void openMessage(prev);
      } else if (key === "e" && activeMsg) {
        e.preventDefault();
        void apiFetch(`/api/mail/messages/${activeMsg.id}/move`, {
          method: "PUT",
          body: JSON.stringify({ folder: "archive" }),
        }).then(() => {
          toast.success("Archived");
          void refreshAfterAction(true);
        });
      } else if (key === "#" && activeMsg) {
        e.preventDefault();
        void apiFetch(`/api/mail/messages/${activeMsg.id}/move`, {
          method: "PUT",
          body: JSON.stringify({ folder: "trash" }),
        }).then(() => {
          toast.success("Moved to Trash");
          void refreshAfterAction(true);
        });
      } else if (key === "s" && activeMsg) {
        e.preventDefault();
        void apiFetch(`/api/mail/messages/${activeMsg.id}/star`, {
          method: "PUT",
          body: JSON.stringify({ is_starred: !activeMsg.is_starred }),
        }).then(() => void refreshAfterAction(false));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, messages, activeMsg]);

  const toggleRowStar = async (e: React.MouseEvent, msg: MailMessage) => {
    e.stopPropagation();
    try {
      await apiFetch(`/api/mail/messages/${msg.id}/star`, {
        method: "PUT",
        body: JSON.stringify({ is_starred: !msg.is_starred }),
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, is_starred: !msg.is_starred } : m))
      );
      if (activeMsg?.id === msg.id) {
        setActiveMsg({ ...activeMsg, is_starred: !msg.is_starred });
      }
      loadCounts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update star");
    }
  };

  const handleInlineUndo = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    try {
      await apiFetch(`/api/mail/messages/${id}/undo`, { method: "POST" });
      toast.success("Send canceled and moved back to Drafts");
      refreshAfterAction(activeMsg?.id === id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not undo send");
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === messages.length && messages.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(messages.map((m) => m.id)));
    }
  };

  const runBulk = async (action: "read" | "unread" | "archive" | "spam" | "trash" | "delete") => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    try {
      await Promise.all(
        ids.map((id) => {
          if (action === "read") {
            return apiFetch(`/api/mail/messages/${id}/read`, {
              method: "PUT",
              body: JSON.stringify({ is_read: true }),
            });
          }
          if (action === "unread") {
            return apiFetch(`/api/mail/messages/${id}/read`, {
              method: "PUT",
              body: JSON.stringify({ is_read: false }),
            });
          }
          if (action === "delete") {
            return apiFetch(`/api/mail/messages/${id}`, { method: "DELETE" });
          }
          return apiFetch(`/api/mail/messages/${id}/move`, {
            method: "PUT",
            body: JSON.stringify({ folder: action }),
          });
        })
      );
      toast.success(`Updated ${ids.length} message${ids.length > 1 ? "s" : ""}`);
      refreshAfterAction(ids.includes(activeMsg?.id || -1));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk action failed");
    }
  };

  const handleAcceptPolicy = async () => {
    setAcceptingPolicy(true);
    try {
      await apiFetch("/api/auth/accept-mail-policy", { method: "POST" });
      setUser((prev) => (prev ? { ...prev, mail_policy_accepted_at: new Date().toISOString() } : prev));
      toast.success("Mail transparency policy accepted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not accept policy");
    } finally {
      setAcceptingPolicy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    toast.success("Signed out");
    router.replace("/login");
  };

  const switchFolder = (f: FolderKey) => {
    setFolder(f);
    setSelectedLabelId(0);
    setPage(1);
    setActiveMsg(null);
    setMobileDrawerOpen(false);
  };

  const switchLabel = (lblId: number) => {
    setSelectedLabelId(lblId);
    setFolder("all_mail");
    setPage(1);
    setActiveMsg(null);
    setMobileDrawerOpen(false);
  };

  if (!authReady || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F6F2]">
        <div className="w-6 h-6 bg-[#FCCF00] animate-pulse" />
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#FAFAF7] border-r border-[#E5E2D9] w-64">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E2D9] lg:hidden">
        <span className="font-serif text-lg text-[#1D2023]">Webmail</span>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="rounded p-1 text-[#5A6068] hover:text-[#1D2023]"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="p-3 space-y-2.5">
        <div className="space-y-1">
          <label className="font-mono text-[10px] uppercase tracking-wider text-[#8A8F98] px-1">
            Active Inbox
          </label>
          <select
            value={selectedBoxId}
            onChange={(e) => {
              setSelectedBoxId(Number(e.target.value));
              setPage(1);
              setActiveMsg(null);
            }}
            className="h-9 w-full rounded-lg border border-[#D4D0C5] bg-white px-2.5 text-xs text-[#1D2023]"
          >
            <option value={0}>
              {user.role === "admin" ? "All Company Inboxes" : "All My Inboxes"}
            </option>
            {activeBoxes.map((b) => (
              <option key={b.id} value={b.id}>
                {b.address}
              </option>
            ))}
          </select>
        </div>

        <Button
          type="button"
          variant="accent"
          className="w-full justify-center"
          onClick={() => {
            setEditingDraft(null);
            setComposeOpen(true);
            setMobileDrawerOpen(false);
          }}
        >
          <Plus className="h-4 w-4" /> Compose
        </Button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">
        {FOLDERS.map((f) => {
          const Icon = f.icon;
          const active = folder === f.key && !selectedLabelId;
          const count = counts[f.key] || 0;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => switchFolder(f.key)}
              className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-[#FFF5C2] text-[#1D2023] font-semibold"
                  : "text-[#42474F] hover:bg-[#EFECE4]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                {f.label}
              </span>
              {count > 0 && (
                <span
                  className={`font-mono text-[11px] rounded-full px-1.5 py-0.5 ${
                    f.key === "inbox" ? "bg-[#FCCF00] text-[#1D2023] font-semibold" : "text-[#5A6068]"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}

        {/* Labels Section */}
        <div className="pt-4 pb-1 px-3 flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#8A8F98]">
            Labels
          </span>
          <button
            type="button"
            onClick={() => {
              setLabelsOpen(true);
              setMobileDrawerOpen(false);
            }}
            className="text-[#5A6068] hover:text-[#1D2023]"
            title="Manage labels"
            aria-label="Manage labels"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        {labels.length === 0 ? (
          <button
            type="button"
            onClick={() => setLabelsOpen(true)}
            className="w-full px-3 py-1.5 text-left text-xs text-[#8A8F98] hover:text-[#1D2023]"
          >
            + Create label
          </button>
        ) : (
          labels.map((lbl) => {
            const active = selectedLabelId === lbl.id;
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={() => switchLabel(lbl.id)}
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs transition-colors ${
                  active ? "bg-[#FFF5C2] font-semibold text-[#1D2023]" : "text-[#42474F] hover:bg-[#EFECE4]"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: lbl.color || "#FCCF00" }}
                />
                <span className="truncate">{lbl.name}</span>
              </button>
            );
          })
        )}
      </nav>

      <div className="border-t border-[#E5E2D9] p-3 space-y-1">
        <button
          type="button"
          onClick={() => {
            setManageBoxesOpen(true);
            setMobileDrawerOpen(false);
          }}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-[#42474F] hover:bg-[#EFECE4]"
        >
          <Settings className="h-3.5 w-3.5" /> Manage Mailboxes
        </button>
        <button
          type="button"
          onClick={() => {
            setLabelsOpen(true);
            setMobileDrawerOpen(false);
          }}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-[#42474F] hover:bg-[#EFECE4]"
        >
          <TagIcon className="h-3.5 w-3.5" /> Manage Labels
        </button>
        <button
          type="button"
          onClick={() => {
            setSubsOpen(true);
            setMobileDrawerOpen(false);
          }}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-[#42474F] hover:bg-[#EFECE4]"
        >
          <BellOff className="h-3.5 w-3.5" /> Manage Subscriptions
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-red-700 hover:bg-red-50"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  const policyNeeded = !user.mail_policy_accepted_at && user.role !== "admin";
  const defaultComposeBoxId = selectedBoxId || activeBoxes.find((b) => b.is_default)?.id || activeBoxes[0]?.id;

  return (
    <div className="h-screen flex flex-col bg-[#F7F6F2] overflow-hidden">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 border-b border-[#E5E2D9] bg-white px-3 sm:px-4 h-14 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="lg:hidden rounded-lg border border-[#D4D0C5] p-1.5 text-[#1D2023]"
            aria-label="Open mail menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <Link
            href={user.role === "admin" ? "/admin" : "/portal"}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#5A6068] hover:text-[#1D2023]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Workspace
          </Link>
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCCF00] text-[#1D2023] shrink-0">
            <Mail className="h-4 w-4" />
          </div>
          <span className="font-serif text-base sm:text-lg text-[#1D2023] truncate hidden sm:inline">
            PayTrizz Mail
          </span>
        </div>

        {/* Search */}
        <div className="flex-1 max-w-xl relative">
          <Search className="h-4 w-4 text-[#8A8F98] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            ref={searchInputRef}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search mail (from:, subject:, is:unread)"
            className="h-9 pl-9 bg-[#F7F6F2] border-[#E5E2D9] text-xs sm:text-sm"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4D0C5] bg-white font-mono text-xs text-[#5A6068] hover:text-[#1D2023] cursor-pointer"
          >
            ?
          </button>
          <Button
            type="button"
            variant="accent"
            size="sm"
            aria-label="Compose new email"
            onClick={() => {
              setEditingDraft(null);
              setComposeOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Compose</span>
          </Button>
          <button
            type="button"
            onClick={handleLogout}
            className="hidden sm:inline-flex rounded-lg border border-[#D4D0C5] p-2 text-[#5A6068] hover:text-red-700 hover:border-red-200"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Mobile Mailbox Switcher Strip */}
      <div className="lg:hidden flex items-center gap-2 border-b border-[#E5E2D9] bg-[#FAFAF7] px-3 py-2 shrink-0">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#8A8F98] shrink-0">
          Inbox
        </span>
        <select
          value={selectedBoxId}
          onChange={(e) => {
            setSelectedBoxId(Number(e.target.value));
            setPage(1);
            setActiveMsg(null);
          }}
          className="h-8 w-full min-w-0 rounded-lg border border-[#D4D0C5] bg-white px-2.5 text-xs leading-normal text-[#1D2023]"
          aria-label="Filter by mailbox"
        >
          <option value={0}>
            {user.role === "admin" ? "All Company Inboxes" : "All My Inboxes"}
          </option>
          {activeBoxes.map((b) => (
            <option key={b.id} value={b.id}>
              {b.address}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex shrink-0 h-full">{sidebarContent}</aside>

        {/* Mobile Drawer (smooth off-canvas slide) */}
        <div
          className={`fixed inset-0 z-50 lg:hidden flex transition-opacity duration-300 ease-out ${
            mobileDrawerOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
          }`}
          aria-hidden={!mobileDrawerOpen}
        >
          <div
            className={`h-full shadow-2xl transition-transform duration-300 ease-out ${
              mobileDrawerOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            {sidebarContent}
          </div>
          <button
            type="button"
            className="flex-1 bg-black/50 backdrop-blur-[1px]"
            aria-label="Close drawer"
            onClick={() => setMobileDrawerOpen(false)}
          />
        </div>

        {/* Message List Pane */}
        <section
          className={`flex flex-col border-r border-[#E5E2D9] bg-white min-w-0 ${
            activeMsg ? "hidden lg:flex lg:w-[370px] xl:w-[410px] shrink-0" : "flex-1 lg:w-[370px] xl:w-[410px] lg:flex-none shrink-0"
          }`}
        >
          {/* List Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2D9] px-3 py-2 bg-[#FAFAF7]">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={messages.length > 0 && selectedIds.size === messages.length}
                onChange={toggleSelectAll}
                className="rounded border-[#D4D0C5]"
                aria-label="Select all messages"
              />
              {selectedIds.size > 0 ? (
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-mono text-[#5A6068] mr-1">
                    {selectedIds.size}
                  </span>
                  <button
                    type="button"
                    onClick={() => runBulk("read")}
                    className="rounded p-1 hover:bg-[#EFECE4]"
                    title="Mark read"
                  >
                    <MailOpen className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => runBulk("unread")}
                    className="rounded p-1 hover:bg-[#EFECE4]"
                    title="Mark unread"
                  >
                    <Mail className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => runBulk("archive")}
                    className="rounded p-1 hover:bg-[#EFECE4]"
                    title="Archive"
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => runBulk("spam")}
                    className="rounded p-1 hover:bg-[#EFECE4]"
                    title="Report spam"
                  >
                    <AlertOctagon className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (folder === "trash" || folder === "drafts") {
                        setConfirmBulkDelete(true);
                      } else {
                        void runBulk("trash");
                      }
                    }}
                    className="rounded p-1 text-red-600 hover:bg-red-50"
                    title={folder === "trash" || folder === "drafts" ? "Delete permanently" : "Move to Trash"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#5A6068]">
                  {selectedLabelId
                    ? labels.find((l) => l.id === selectedLabelId)?.name || "Label"
                    : FOLDERS.find((f) => f.key === folder)?.label}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-mono text-[#8A8F98]">{totalMsgs}</span>
              <button
                type="button"
                onClick={() => {
                  loadCounts();
                  loadMessages();
                }}
                className="rounded p-1 text-[#5A6068] hover:bg-[#EFECE4]"
                title="Refresh"
                aria-label="Refresh"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#F0EDE6]">
            {loadingList && messages.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#8A8F98]">Loading messages...</div>
            ) : messages.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Mail className="h-7 w-7 text-[#C4C0B5] mx-auto" />
                <div className="text-sm text-[#5A6068]">No messages in this view</div>
              </div>
            ) : (
              messages.map((m) => {
                const isSelected = activeMsg?.id === m.id;
                const checked = selectedIds.has(m.id);
                return (
                  <div
                    key={m.id}
                    onClick={() => openMessage(m)}
                    className={`flex items-start gap-2.5 px-3 py-3 cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#FFF5C2]/70"
                        : !m.is_read
                        ? "bg-[#FAFAF7] hover:bg-[#F3F1EB]"
                        : "bg-white hover:bg-[#FAFAF7]"
                    }`}
                  >
                    <div
                      className="flex flex-col items-center gap-2 pt-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(m.id)}
                        className="rounded border-[#D4D0C5]"
                        aria-label={`Select ${m.subject}`}
                      />
                      <button
                        type="button"
                        onClick={(e) => toggleRowStar(e, m)}
                        aria-label={m.is_starred ? "Unstar" : "Star"}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            m.is_starred
                              ? "fill-[#FCCF00] text-[#D4A700]"
                              : "text-[#B5B0A3] hover:text-[#1D2023]"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs truncate ${
                            !m.is_read ? "font-bold text-[#1D2023]" : "font-medium text-[#42474F]"
                          }`}
                        >
                          {m.from_name || m.from_address}
                        </span>
                        <span className="text-[11px] text-[#8A8F98] shrink-0 flex items-center gap-1">
                          {m.has_attachments && <Paperclip className="h-3 w-3" />}
                          {formatMailDate(m.sort_at, true)}
                        </span>
                      </div>
                      <div
                        className={`text-xs truncate ${
                          !m.is_read ? "font-semibold text-[#1D2023]" : "text-[#2A2E33]"
                        }`}
                      >
                        {m.subject || "(no subject)"}
                      </div>
                      <div className="text-[11px] text-[#737880] truncate">{m.snippet}</div>
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        {m.state === "draft" && <Badge variant="soft">Draft</Badge>}
                        {m.state === "queued" && (
                          <button
                            type="button"
                            onClick={(e) => handleInlineUndo(e, m.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900 hover:bg-amber-200"
                          >
                            <Undo2 className="h-2.5 w-2.5" /> Undo
                          </button>
                        )}
                        {m.state === "scheduled" && <Badge variant="soft">Scheduled</Badge>}
                        {(m.state === "failed" || m.delivery_status === "bounced") && (
                          <Badge variant="danger">{m.delivery_status || "failed"}</Badge>
                        )}
                        {m.snoozed_until && <Badge variant="warning">Snoozed</Badge>}
                        {(m.labels || []).map((lbl) => (
                          <span
                            key={lbl.id}
                            className="inline-flex items-center gap-1 rounded-full border border-[#E5E2D9] bg-white px-1.5 py-0 text-[10px] text-[#42474F]"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: lbl.color || "#FCCF00" }}
                            />
                            {lbl.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination */}
          {lastPage > 1 && (
            <div className="flex items-center justify-between border-t border-[#E5E2D9] px-3 py-2 bg-[#FAFAF7] text-xs">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </Button>
              <span className="font-mono text-[11px] text-[#5A6068]">
                {page} / {lastPage}
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </section>

        {/* Thread Viewer Pane */}
        <main className={`flex-1 min-w-0 h-full ${activeMsg ? "block" : "hidden lg:flex lg:flex-col"}`}>
          {activeMsg ? (
            <ThreadViewer
              message={activeMsg}
              mailboxes={activeBoxes}
              labels={labels}
              folder={folder}
              isAdmin={user.role === "admin"}
              onBackMobile={() => setActiveMsg(null)}
              onRefresh={refreshAfterAction}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center bg-[#FAFAF7] p-8 text-center">
              <div className="h-14 w-14 rounded-2xl bg-[#FFF5C2] flex items-center justify-center mb-4">
                <Mail className="h-7 w-7 text-[#1D2023]" />
              </div>
              <h3 className="font-serif text-xl text-[#1D2023]">Select an email to read</h3>
              <p className="text-sm text-[#5A6068] mt-1 max-w-xs">
                Choose a conversation from the list to view the full thread, download attachments, and reply inline.
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Dialogs */}
      <ComposeDialog
        open={composeOpen}
        onOpenChange={(v) => {
          setComposeOpen(v);
          if (!v) setEditingDraft(null);
        }}
        mailboxes={activeBoxes}
        defaultMailboxId={defaultComposeBoxId}
        draft={editingDraft}
        isAdmin={user.role === "admin"}
        onSent={() => refreshAfterAction(false)}
      />
      <ManageMailboxesDialog
        open={manageBoxesOpen}
        onOpenChange={setManageBoxesOpen}
        active={activeBoxes}
        deleted={deletedBoxes}
        isAdmin={user.role === "admin"}
        onRefresh={loadMailboxes}
      />
      <LabelsDialog
        open={labelsOpen}
        onOpenChange={setLabelsOpen}
        labels={labels}
        onRefresh={() => {
          loadLabels();
          loadMessages();
        }}
      />
      <SubscriptionsDialog
        open={subsOpen}
        onOpenChange={setSubsOpen}
        mailboxId={selectedBoxId || undefined}
      />
      <MailPolicyDialog
        open={policyNeeded}
        loading={acceptingPolicy}
        onAccept={handleAcceptPolicy}
      />
      <ConfirmDialog
        open={confirmBulkDelete}
        onOpenChange={setConfirmBulkDelete}
        title="Delete Permanently"
        description={`Permanently delete ${selectedIds.size} selected message${selectedIds.size > 1 ? "s" : ""}? This action cannot be undone.`}
        destructive
        confirmLabel="Delete Permanently"
        onConfirm={async () => {
          setConfirmBulkDelete(false);
          await runBulk("delete");
        }}
      />
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShortcutsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#D4D0C5] bg-white p-5 shadow-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-2">
              <h3 className="font-serif text-lg text-[#1D2023]">Keyboard Shortcuts</h3>
              <button type="button" onClick={() => setShortcutsOpen(false)} className="text-[#5A6068] hover:text-[#1D2023] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-y-2 text-xs">
              {[
                ["c", "Compose mail"],
                ["r", "Reply to email"],
                ["/", "Focus search"],
                ["j / k", "Next / Prev email"],
                ["e", "Archive email"],
                ["s", "Toggle star"],
                ["#", "Move to Trash"],
                ["?", "Toggle this help"],
              ].map(([k, desc]) => (
                <React.Fragment key={k}>
                  <dt><kbd className="rounded border border-[#D4D0C5] bg-[#FAFAF7] px-2 py-0.5 font-mono text-[11px]">{k}</kbd></dt>
                  <dd className="text-[#5A6068]">{desc}</dd>
                </React.Fragment>
              ))}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
