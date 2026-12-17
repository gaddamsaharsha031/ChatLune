"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sidebar } from "@/components/sidebar";
import { useTheme } from "@/components/theme-provider";
import { User, Palette, MessageSquare, Trash2, LogOut, Save } from "lucide-react";

interface UserInfo {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  preferences: {
    theme?: "light" | "dark" | "system";
    answerLength?: "concise" | "detailed";
    tone?: "default" | "formal" | "casual";
  };
}

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [name, setName] = useState("");
  const [answerLength, setAnswerLength] = useState("default");
  const [tone, setTone] = useState("default");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          router.push("/login");
          return;
        }
        const data = await res.json();
        setUser(data.user);
        setName(data.user.name);
        setAnswerLength(data.user.preferences?.answerLength ?? "default");
        setTone(data.user.preferences?.tone ?? "default");
      })
      .finally(() => setLoading(false));
  }, [router]);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          preferences: { answerLength, tone },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "Failed to save." });
      } else {
        setMessage({ type: "success", text: "Settings saved." });
        setUser(data.user);
      }
    } catch {
      setMessage({ type: "error", text: "Network error." });
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex gap-1.5">
          <span className="typing-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
          <span className="typing-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
          <span className="typing-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex min-h-screen lg:pl-72">
      <Sidebar />
      <main className="flex-1 px-4 py-8 pt-20 lg:px-8 lg:pt-8">
        <div className="mx-auto max-w-2xl">
          <h1 className="mb-8 text-2xl font-bold">Settings</h1>

          {message && (
            <div
              className={`mb-6 rounded-lg px-4 py-3 text-sm ${
                message.type === "success"
                  ? "border border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/50 dark:text-green-300"
                  : "border border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              }`}
            >
              {message.text}
            </div>
          )}

          {/* Profile */}
          <section className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <div className="mb-4 flex items-center gap-2">
              <User size={18} className="text-brand-600" />
              <h2 className="font-semibold">Profile</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="name">Display name</label>
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-brand-400"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="email">Email</label>
                <input
                  id="email"
                  value={user.email}
                  disabled
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] px-3 py-2.5 text-sm text-[var(--text-muted)]"
                />
                <p className="mt-1 text-xs text-[var(--text-muted)]">Email cannot be changed.</p>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Member since {new Date(user.createdAt).toLocaleDateString()}
              </p>
            </div>
          </section>

          {/* Appearance */}
          <section className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <div className="mb-4 flex items-center gap-2">
              <Palette size={18} className="text-brand-600" />
              <h2 className="font-semibold">Appearance</h2>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">Theme</label>
              <div className="flex gap-2">
                {(["light", "dark", "system"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTheme(t)}
                    className={`rounded-lg border px-4 py-2 text-sm capitalize transition ${
                      theme === t
                        ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300"
                        : "border-[var(--border)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* AI preferences */}
          <section className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <div className="mb-4 flex items-center gap-2">
              <MessageSquare size={18} className="text-brand-600" />
              <h2 className="font-semibold">AI preferences</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium" htmlFor="answer-length">Answer length</label>
                <select
                  id="answer-length"
                  value={answerLength}
                  onChange={(e) => setAnswerLength(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-brand-400"
                >
                  <option value="default">Default</option>
                  <option value="concise">Concise</option>
                  <option value="detailed">Detailed</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium" htmlFor="tone">Response tone</label>
                <select
                  id="tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-brand-400"
                >
                  <option value="default">Default</option>
                  <option value="formal">Formal</option>
                  <option value="casual">Casual</option>
                </select>
              </div>
            </div>
          </section>

          {/* Actions */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={save}
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Save size={16} />
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-5 py-2.5 text-sm hover:bg-[var(--surface-hover)]"
            >
              <LogOut size={16} /> Log out
            </button>
            <Link
              href="/"
              className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-5 py-2.5 text-sm hover:bg-[var(--surface-hover)]"
            >
              <Trash2 size={16} /> Back to chats
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
