"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  MessageSquare,
  Plus,
  Search,
  Settings,
  LogOut,
  Sun,
  Moon,
  Sparkles,
  Trash2,
  Pencil,
  X,
  Check,
  Image as ImageIcon,
} from "lucide-react";
import { useTheme } from "./theme-provider";

interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
  preview: string;
}

interface UserInfo {
  id: string;
  email: string;
  name: string;
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [search, setSearch] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const pathname = usePathname();
  const router = useRouter();
  const { setTheme, resolvedTheme } = useTheme();

  const load = async () => {
    const [convoRes, meRes] = await Promise.all([
      fetch("/api/conversations"),
      fetch("/api/auth/me"),
    ]);
    if (convoRes.ok) {
      const data = await convoRes.json();
      setConversations(data.conversations);
    }
    if (meRes.ok) {
      const data = await meRes.json();
      setUser(data.user);
    } else {
      setUser(null);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [pathname]);

  const filtered = conversations.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase())
  );

  const newChat = async () => {
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "New chat" }),
    });
    if (res.ok) {
      const { conversation } = await res.json();
      router.push(`/chat/${conversation.id}`);
      setOpen(false);
    }
  };

  const deleteConvo = async (id: string) => {
    if (!confirm("Delete this conversation? This cannot be undone.")) return;
    await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    if (pathname === `/chat/${id}`) router.push("/");
    load();
  };

  const renameConvo = async (id: string) => {
    if (!renameValue.trim()) return;
    await fetch(`/api/conversations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: renameValue.trim() }),
    });
    setRenamingId(null);
    load();
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700">
          <Sparkles size={16} className="text-white" />
        </div>
        <span className="text-lg font-bold bg-gradient-to-r from-brand-600 to-brand-400 bg-clip-text text-transparent dark:from-brand-400 dark:to-brand-300">
          ChatLume
        </span>
      </div>

      {/* New chat */}
      <div className="px-3 pb-2">
        <button
          onClick={newChat}
          className="flex w-full items-center gap-2 rounded-xl bg-brand-600 px-3 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700"
        >
          <Plus size={16} /> New chat
        </button>
        {user && (
          <Link
            href="/create"
            className="mt-2 flex w-full items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-hover)]"
          >
            <ImageIcon size={16} /> Create image
          </Link>
        )}
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats…"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2 pl-8 pr-3 text-sm outline-none focus:border-brand-400"
          />
        </div>
      </div>

      {/* Conversations */}
      <nav className="flex-1 overflow-y-auto px-3" aria-label="Conversations">
        {filtered.length === 0 && (
          <p className="px-2 py-4 text-xs text-[var(--text-muted)]">
            {search ? "No chats match your search." : "No conversations yet."}
          </p>
        )}
        {filtered.map((c) => (
          <div
            key={c.id}
            className={`group mb-0.5 flex items-center rounded-lg transition ${
              pathname === `/chat/${c.id}`
                ? "bg-brand-100 dark:bg-brand-900/40"
                : "hover:bg-[var(--surface-hover)]"
            }`}
          >
            {renamingId === c.id ? (
              <div className="flex flex-1 items-center gap-1 px-2 py-1.5">
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") renameConvo(c.id);
                    if (e.key === "Escape") setRenamingId(null);
                  }}
                  className="flex-1 rounded border border-brand-400 bg-[var(--surface)] px-2 py-1 text-sm outline-none"
                />
                <button onClick={() => renameConvo(c.id)} className="p-1 text-brand-600" aria-label="Save name">
                  <Check size={14} />
                </button>
                <button onClick={() => setRenamingId(null)} className="p-1 text-[var(--text-muted)]" aria-label="Cancel">
                  <X size={14} />
                </button>
              </div>
            ) : (
              <>
                <Link
                  href={`/chat/${c.id}`}
                  className="flex-1 truncate px-3 py-2 text-sm text-[var(--text)]"
                  title={c.title}
                >
                  {c.title}
                </Link>
                <div className="hidden gap-0.5 pr-1 group-hover:flex">
                  <button
                    onClick={() => {
                      setRenamingId(c.id);
                      setRenameValue(c.title);
                    }}
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--border)] hover:text-[var(--text)]"
                    aria-label="Rename chat"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    onClick={() => deleteConvo(c.id)}
                    className="rounded p-1 text-[var(--text-muted)] hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30"
                    aria-label="Delete chat"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-[var(--border)] p-3">
        <div className="mb-2 flex items-center gap-1">
          <Link
            href="/settings"
            className="flex flex-1 items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
          >
            <Settings size={15} /> Settings
          </Link>
          <button
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
            aria-label="Toggle theme"
          >
            {resolvedTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
        {user ? (
          <div className="flex items-center justify-between rounded-lg px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-[var(--text-muted)]">{user.email}</p>
            </div>
            <button
              onClick={logout}
              className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-red-500"
              aria-label="Log out"
            >
              <LogOut size={15} />
            </button>
          </div>
        ) : (
          <div className="flex gap-2 px-1">
            <Link
              href="/login"
              className="flex-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-center text-sm hover:bg-[var(--surface-hover)]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="flex-1 rounded-lg bg-brand-600 px-3 py-1.5 text-center text-sm font-medium text-white hover:bg-brand-700"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="fixed left-0 right-0 top-0 z-40 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 lg:hidden">
        <button
          onClick={() => setOpen(!open)}
          className="rounded-lg p-2 hover:bg-[var(--surface-hover)]"
          aria-label="Toggle menu"
        >
          <MessageSquare size={20} />
        </button>
        <span className="font-bold text-brand-600 dark:text-brand-400">ChatLume</span>
        <div className="w-9" />
      </div>

      {/* Desktop sidebar */}
      <aside className="fixed left-0 top-0 z-30 hidden h-full w-72 border-r border-[var(--border)] bg-[var(--bg-secondary)] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 bg-[var(--bg-secondary)] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
