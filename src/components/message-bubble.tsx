"use client";

import { useState } from "react";
import { Copy, Check, ThumbsUp, ThumbsDown, Bookmark, RotateCcw, Volume2 } from "lucide-react";
import { Markdown } from "./markdown";
import type { Message } from "@/lib/types";

interface MessageBubbleProps {
  message: Message;
  isStreaming?: boolean;
  onRegenerate?: () => void;
  onRate?: (rating: "up" | "down") => void;
  onBookmark?: () => void;
}

export function MessageBubble({ message, isStreaming, onRegenerate, onRate, onBookmark }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const copy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (isUser) {
    return (
      <div className="animate-fade-in flex justify-end px-4 py-3">
        <div className="max-w-[85%]">
          {message.attachments?.length ? (
            <div className="mb-1.5 flex flex-wrap justify-end gap-1.5">
              {message.attachments.map((att) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={att.url}
                  src={att.url}
                  alt="Attached image"
                  className="max-h-48 rounded-xl border border-white/20 object-cover"
                />
              ))}
            </div>
          ) : null}
          {message.content && (
            <div className="rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-[15px] text-white whitespace-pre-wrap">
              {message.content}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in px-4 py-3">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-start gap-3">
          <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-[10px] font-bold text-white">
            CL
          </div>
          <div className="min-w-0 flex-1">
            {message.attachments?.length ? (
              <div className="mb-2 flex flex-wrap gap-2">
                {message.attachments.map((att) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={att.url}
                    src={att.url}
                    alt="Generated image"
                    className="max-h-80 rounded-xl border border-[var(--border)] object-cover"
                  />
                ))}
              </div>
            ) : null}
            {isStreaming && !message.content ? (
              <div className="flex gap-1.5 py-2" aria-label="Generating response">
                <span className="typing-dot h-2 w-2 rounded-full bg-brand-500" />
                <span className="typing-dot h-2 w-2 rounded-full bg-brand-500" />
                <span className="typing-dot h-2 w-2 rounded-full bg-brand-500" />
              </div>
            ) : (
              <Markdown content={message.content} />
            )}

            {!isStreaming && message.content && (
              <div className="mt-2 flex items-center gap-1 text-[var(--text-muted)]">
                <button
                  onClick={copy}
                  className="rounded-lg p-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                  aria-label="Copy response"
                  title="Copy"
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
                <button
                  onClick={() => {
                    const utterance = new SpeechSynthesisUtterance(message.content);
                    speechSynthesis.speak(utterance);
                  }}
                  className="rounded-lg p-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                  aria-label="Read aloud"
                  title="Read aloud"
                >
                  <Volume2 size={14} />
                </button>
                {onRegenerate && (
                  <button
                    onClick={onRegenerate}
                    className="rounded-lg p-1.5 hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                    aria-label="Regenerate response"
                    title="Regenerate"
                  >
                    <RotateCcw size={14} />
                  </button>
                )}
                {onRate && (
                  <>
                    <button
                      onClick={() => onRate("up")}
                      className={`rounded-lg p-1.5 hover:bg-[var(--surface-hover)] ${message.rating === "up" ? "text-brand-600" : "hover:text-[var(--text)]"}`}
                      aria-label="Good response"
                      title="Good response"
                    >
                      <ThumbsUp size={14} />
                    </button>
                    <button
                      onClick={() => onRate("down")}
                      className={`rounded-lg p-1.5 hover:bg-[var(--surface-hover)] ${message.rating === "down" ? "text-red-500" : "hover:text-[var(--text)]"}`}
                      aria-label="Bad response"
                      title="Bad response"
                    >
                      <ThumbsDown size={14} />
                    </button>
                  </>
                )}
                {onBookmark && (
                  <button
                    onClick={onBookmark}
                    className={`rounded-lg p-1.5 hover:bg-[var(--surface-hover)] ${message.bookmarked ? "text-brand-600" : "hover:text-[var(--text)]"}`}
                    aria-label="Bookmark response"
                    title="Bookmark"
                  >
                    <Bookmark size={14} fill={message.bookmarked ? "currentColor" : "none"} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
