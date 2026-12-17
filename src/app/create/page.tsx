"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sidebar } from "@/components/sidebar";
import { Sparkles, Image as ImageIcon, Download, Loader2, ArrowLeft } from "lucide-react";

interface GeneratedImage {
  url: string;
  prompt: string;
}

const EXAMPLES = [
  "A futuristic city skyline at sunset, digital art",
  "A cute robot assistant with purple accents",
  "Abstract purple gradient waves, minimal",
  "A cozy study desk with books and coffee, warm light",
];

export default function CreatePage() {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string } | null>(null);
  const [checking, setChecking] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [images, setImages] = useState<GeneratedImage[]>([]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          router.push("/login");
          return;
        }
        const data = await res.json();
        setUser(data.user);
      })
      .finally(() => setChecking(false));
  }, [router]);

  const generate = async (text?: string) => {
    const p = (text ?? prompt).trim();
    if (!p || generating) return;
    setGenerating(true);
    setError("");
    try {
      const res = await fetch("/api/images/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: p }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Generation failed.");
        return;
      }
      setImages((prev) => [{ url: data.url, prompt: data.prompt }, ...prev].slice(0, 12));
      setPrompt("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  if (checking) {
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
        <div className="mx-auto max-w-4xl">
          <div className="mb-8 flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
              aria-label="Back"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold">
                <ImageIcon size={22} className="text-brand-600" /> Create image
              </h1>
              <p className="text-sm text-[var(--text-secondary)]">
                Describe what you want and Gemini will generate it.
              </p>
            </div>
          </div>

          {/* Prompt box */}
          <div className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  generate();
                }
              }}
              placeholder="Describe the image you want to create…"
              rows={3}
              className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-[var(--text-muted)]"
            />
            <div className="mt-2 flex items-center justify-between">
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    onClick={() => generate(ex)}
                    disabled={generating}
                    className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] transition hover:border-brand-300 hover:text-brand-600 disabled:opacity-50"
                  >
                    {ex.length > 32 ? ex.slice(0, 32) + "…" : ex}
                  </button>
                ))}
              </div>
              <button
                onClick={() => generate()}
                disabled={!prompt.trim() || generating}
                className="flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                {generating ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                {generating ? "Generating…" : "Generate"}
              </button>
            </div>
            {error && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </p>
            )}
          </div>

          {/* Results */}
          {images.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {images.map((img) => (
                <figure key={img.url} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.prompt} className="w-full object-cover" />
                  <figcaption className="flex items-center justify-between gap-2 p-3">
                    <span className="truncate text-xs text-[var(--text-secondary)]">{img.prompt}</span>
                    <a
                      href={img.url}
                      download
                      className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1 text-xs hover:bg-[var(--surface-hover)]"
                    >
                      <Download size={12} /> Save
                    </a>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}

          {images.length === 0 && !generating && (
            <div className="flex flex-col items-center py-16 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-100 dark:bg-brand-950/50">
                <ImageIcon size={28} className="text-brand-600" />
              </div>
              <p className="text-[var(--text-secondary)]">Your generated images will appear here.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
