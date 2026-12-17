"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { ChatInput } from "@/components/chat-input";
import { MessageBubble } from "@/components/message-bubble";
import type { Conversation, Message } from "@/lib/types";

const SUGGESTED_PROMPTS = [
  "Summarize this text for me",
  "Explain quantum computing simply",
  "Help me write a professional email",
  "Quiz me on world history",
  "Debug this code",
  "Translate this to Spanish",
];

function ChatPageInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [convo, setConvo] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [streamingImages, setStreamingImages] = useState<{ type: "image"; url: string; mimeType: string }[]>([]);
  const [imageStatus, setImageStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
     
    setConvo(null);
     
    setError(null);
    fetch(`/api/conversations/${id}`)
      .then(async (res) => {
        if (!res.ok) {
          setError("Conversation not found.");
          return;
        }
        const data = await res.json();
        setConvo(data.conversation);
      })
      .catch(() => setError("Failed to load conversation."))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [convo?.messages.length, streamingContent]);

  const sendMessage = useCallback(
    async (text: string, attachments?: { url: string; mimeType: string; name: string }[]) => {
      if (isGenerating) return;
      setError(null);
      setIsGenerating(true);
      setStreamingContent("");
      setStreamingImages([]);
      setImageStatus(null);

      // Optimistically add user message
      const tempUserMsg: Message = {
        id: `temp-${Date.now()}`,
        role: "user",
        content: text,
        createdAt: new Date().toISOString(),
        ...(attachments?.length
          ? {
              attachments: attachments.map((a) => ({
                type: "image" as const,
                url: a.url,
                mimeType: a.mimeType,
              })),
            }
          : {}),
      };
      setConvo((prev) =>
        prev ? { ...prev, messages: [...prev.messages, tempUserMsg] } : prev
      );

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: id,
            message: text,
            ...(attachments?.length
              ? { attachments: attachments.map((a) => ({ url: a.url, mimeType: a.mimeType })) }
              : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to send message.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const event = JSON.parse(line.slice(5));
              if (event.type === "token") {
                setStreamingContent((prev) => prev + event.content);
              } else if (event.type === "image") {
                setStreamingImages((prev) => [...prev, { type: "image", url: event.url, mimeType: event.mimeType }]);
                setImageStatus(null);
              } else if (event.type === "image_status") {
                setImageStatus(event.status === "generating" ? "Generating image…" : null);
              } else if (event.type === "error") {
                setError(event.message);
              } else if (event.type === "done") {
                // Reload conversation to get persisted messages
                const convoRes = await fetch(`/api/conversations/${id}`);
                if (convoRes.ok) {
                  const data = await convoRes.json();
                  setConvo(data.conversation);
                }
              }
            } catch {
              // skip malformed event
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          // stopped — reload to get partial response
          const convoRes = await fetch(`/api/conversations/${id}`);
          if (convoRes.ok) {
            const data = await convoRes.json();
            setConvo(data.conversation);
          }
        } else {
          setError(err instanceof Error ? err.message : "Something went wrong.");
          // Remove optimistic message on failure
          setConvo((prev) =>
            prev
              ? { ...prev, messages: prev.messages.filter((m) => m.id !== tempUserMsg.id) }
              : prev
          );
        }
      } finally {
        setIsGenerating(false);
        setStreamingContent("");
        setStreamingImages([]);
        setImageStatus(null);
        abortRef.current = null;
      }
    },
    [id, isGenerating]
  );

  // Pick up a pending message passed from the homepage
  useEffect(() => {
     
    if (loading || !convo) return;
    const pending = sessionStorage.getItem(`pending-msg-${id}`);
    if (pending) {
      sessionStorage.removeItem(`pending-msg-${id}`);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      sendMessage(pending);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, convo?.id]);

  const stop = () => {
    abortRef.current?.abort();
  };

  const regenerate = async () => {
    if (isGenerating || !convo) return;
    setIsGenerating(true);
    setStreamingContent("");
    setError(null);

    // Remove last assistant message optimistically
    setConvo((prev) => {
      if (!prev) return prev;
      const msgs = [...prev.messages];
      while (msgs.length && msgs[msgs.length - 1].role === "assistant") msgs.pop();
      return { ...prev, messages: msgs };
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: id, regenerate: true }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error("Failed to regenerate.");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(5));
            if (event.type === "token") setStreamingContent((p) => p + event.content);
            else if (event.type === "error") setError(event.message);
            else if (event.type === "done") {
              const convoRes = await fetch(`/api/conversations/${id}`);
              if (convoRes.ok) setConvo((await convoRes.json()).conversation);
            }
          } catch { /* skip */ }
        }
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setError("Failed to regenerate response.");
      }
    } finally {
      setIsGenerating(false);
      setStreamingContent("");
      abortRef.current = null;
    }
  };

  const rateMessage = async (messageId: string, rating: "up" | "down") => {
    setConvo((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === messageId ? { ...m, rating: m.rating === rating ? null : rating } : m
        ),
      };
    });
    await fetch(`/api/conversations/${id}/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating }),
    });
  };

  const bookmarkMessage = async (messageId: string) => {
    if (!convo) return;
    const msg = convo.messages.find((m) => m.id === messageId);
    const newVal = !msg?.bookmarked;
    setConvo((prev) =>
      prev
        ? {
            ...prev,
            messages: prev.messages.map((m) =>
              m.id === messageId ? { ...m, bookmarked: newVal } : m
            ),
          }
        : prev
    );
    await fetch(`/api/conversations/${id}/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookmarked: newVal }),
    });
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

  if (error && !convo) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <p className="text-[var(--text-secondary)]">{error}</p>
        <button
          onClick={() => router.push("/")}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700"
        >
          Back to home
        </button>
      </div>
    );
  }

  const messages = convo?.messages ?? [];
  const isEmpty = messages.length === 0 && !isGenerating;

  return (
    <div className="flex h-screen flex-col lg:pl-72">
      <Sidebar />

      {/* Header */}
      <header className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 pt-16 lg:pt-3">
        <h1 className="truncate text-sm font-medium text-[var(--text-secondary)]">
          {convo?.title ?? "Chat"}
        </h1>
        <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-medium text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
          {convo?.model ?? "assistant"}
        </span>
      </header>

      {/* Messages */}
      <main className="flex-1 overflow-y-auto">
        {isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center px-4">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg">
              <span className="text-xl font-bold text-white">CL</span>
            </div>
            <h2 className="mb-2 text-2xl font-bold">How can I help you today?</h2>
            <p className="mb-8 max-w-md text-center text-sm text-[var(--text-secondary)]">
              Ask a question, paste text for summarizing or analysis, or get help with writing, study, and more.
            </p>
            <div className="grid max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left text-sm text-[var(--text-secondary)] transition hover:border-brand-300 hover:bg-[var(--surface-hover)]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-4">
            {messages.map((m, i) => (
              <MessageBubble
                key={m.id}
                message={m}
                onRegenerate={
                  m.role === "assistant" && i === messages.length - 1 && !isGenerating
                    ? regenerate
                    : undefined
                }
                onRate={m.role === "assistant" ? (r) => rateMessage(m.id, r) : undefined}
                onBookmark={m.role === "assistant" ? () => bookmarkMessage(m.id) : undefined}
              />
            ))}
            {isGenerating && (streamingContent || streamingImages.length || imageStatus) && (
              <MessageBubble
                message={{
                  id: "streaming",
                  role: "assistant",
                  content: streamingContent || (imageStatus ?? ""),
                  createdAt: new Date().toISOString(),
                  ...(streamingImages.length ? { attachments: streamingImages } : {}),
                }}
                isStreaming
              />
            )}
            {error && (
              <div className="mx-auto max-w-3xl px-4 py-3">
                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                  <span>{error}</span>
                  <button
                    onClick={() => {
                      setError(null);
                      const lastUser = [...messages].reverse().find((m) => m.role === "user");
                      if (lastUser) sendMessage(lastUser.content);
                    }}
                    className="ml-4 shrink-0 rounded-lg bg-red-100 px-3 py-1 text-xs font-medium hover:bg-red-200 dark:bg-red-900 dark:hover:bg-red-800"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </main>

      {/* Input */}
      <ChatInput
        onSend={sendMessage}
        onStop={stop}
        isGenerating={isGenerating}
        autoFocus
        allowImages={!!convo?.userId}
      />
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="flex gap-1.5">
            <span className="typing-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
            <span className="typing-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
            <span className="typing-dot h-2.5 w-2.5 rounded-full bg-brand-500" />
          </div>
        </div>
      }
    >
      <ChatPageInner />
    </Suspense>
  );
}
