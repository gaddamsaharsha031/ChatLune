"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sidebar } from "@/components/sidebar";
import { ChatInput } from "@/components/chat-input";
import { Sparkles, MessageSquare, ArrowRight, Sun, Moon, LogIn } from "lucide-react";
import { useTheme } from "@/components/theme-provider";

const SUGGESTED_PROMPTS = [
  "Explain how neural networks learn",
  "Write a cover letter for a software job",
  "Create a study plan for my exam",
  "Summarize the plot of Hamlet",
  "Help me debug a Python error",
  "Give me 5 business ideas",
];

interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
  preview: string;
}

interface UserInfo {
  name: string;
  email: string;
}

export default function HomePage() {
  const router = useRouter();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [recent, setRecent] = useState<ConversationSummary[]>([]);
  const [promptIndex, setPromptIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetch("/api/auth/me"), fetch("/api/conversations")])
      .then(async ([meRes, convoRes]) => {
        if (meRes.ok) {
          const data = await meRes.json();
          setUser(data.user);
        }
        if (convoRes.ok) {
          const data = await convoRes.json();
          setRecent(data.conversations.slice(0, 5));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // Rotate suggested prompts
  useEffect(() => {
    const t = setInterval(() => setPromptIndex((i) => (i + 1) % SUGGESTED_PROMPTS.length), 4000);
    return () => clearInterval(t);
  }, []);

  const startChat = async (text?: string) => {
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "New chat" }),
    });
    if (res.ok) {
      const { conversation } = await res.json();
      if (text) {
        // Store pending message in sessionStorage for the chat page to pick up
        sessionStorage.setItem(`pending-msg-${conversation.id}`, text);
      }
      router.push(`/chat/${conversation.id}`);
    }
  };

  const [greeting, setGreeting] = useState("Welcome");

  useEffect(() => {
    const hour = new Date().getHours();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGreeting(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
  }, []);

  return (
    <div className="flex min-h-screen lg:pl-72">
      <Sidebar />

      <main className="flex flex-1 flex-col pt-16 lg:pt-0">
        {/* Top bar: theme toggle + auth */}
        <div className="absolute right-4 top-4 z-10 flex items-center gap-2 lg:right-8 lg:top-6">
          <button
            onClick={() => setTheme(theme === "dark" ? "light" : theme === "light" ? "system" : "dark")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition hover:bg-[var(--surface-hover)]"
            title={`Theme: ${theme} (click to change)`}
            aria-label="Toggle theme"
          >
            {resolvedTheme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {!user && !loading && (
            <Link
              href="/login"
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium transition hover:bg-[var(--surface-hover)]"
            >
              <LogIn size={14} /> Sign in
            </Link>
          )}
        </div>
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
          {/* Welcome animation */}
          <div className="animate-fade-in mb-8 flex flex-col items-center">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 shadow-xl shadow-brand-500/25">
              <Sparkles size={36} className="text-white" />
            </div>
            <h1 className="bg-gradient-to-r from-brand-700 to-brand-400 bg-clip-text text-center text-4xl font-bold text-transparent dark:from-brand-300 dark:to-brand-500 sm:text-5xl">
              {user ? `${greeting}, ${user.name.split(" ")[0]}` : "Welcome to ChatLume"}
            </h1>
            <p className="mt-3 max-w-lg text-center text-[var(--text-secondary)]">
              Your AI assistant for questions, writing, studying, coding, and analysis.
              Paste text, ask anything, get genuinely helpful answers.
            </p>
          </div>

          {/* Chat input */}
          <div className="w-full max-w-2xl">
            <ChatInput
              onSend={(text) => startChat(text)}
              placeholder="Ask anything, or paste text for help…"
              autoFocus
            />
          </div>

          {/* Rotating suggestion */}
          <div className="mt-4 h-6">
            <button
              onClick={() => startChat(SUGGESTED_PROMPTS[promptIndex])}
              className="text-sm text-[var(--text-muted)] transition hover:text-brand-500"
            >
              Try: {SUGGESTED_PROMPTS[promptIndex]}
            </button>
          </div>

          {/* Suggested prompts grid */}
          <div className="mt-8 grid w-full max-w-2xl grid-cols-2 gap-2 sm:grid-cols-3">
            {SUGGESTED_PROMPTS.slice(0, 6).map((prompt) => (
              <button
                key={prompt}
                onClick={() => startChat(prompt)}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-left text-xs text-[var(--text-secondary)] transition hover:border-brand-300 hover:bg-[var(--surface-hover)]"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Recent conversations */}
          {!loading && recent.length > 0 && (
            <div className="mt-12 w-full max-w-2xl">
              <h2 className="mb-3 text-sm font-semibold text-[var(--text-secondary)]">Recent chats</h2>
              <div className="space-y-1">
                {recent.map((c) => (
                  <Link
                    key={c.id}
                    href={`/chat/${c.id}`}
                    className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-[var(--surface-hover)]"
                  >
                    <MessageSquare size={15} className="shrink-0 text-[var(--text-muted)]" />
                    <span className="flex-1 truncate text-sm">{c.title}</span>
                    <ArrowRight size={14} className="text-[var(--text-muted)] opacity-0 transition group-hover:opacity-100" />
                  </Link>
                ))}
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
