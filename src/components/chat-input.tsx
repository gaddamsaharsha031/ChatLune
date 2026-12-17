"use client";

import { useRef, useState } from "react";
import { Send, Square, Paperclip, X, Loader2 } from "lucide-react";

export interface Attachment {
  url: string;
  mimeType: string;
  name: string;
}

interface ChatInputProps {
  onSend: (text: string, attachments?: Attachment[]) => void;
  onStop?: () => void;
  isGenerating?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  allowImages?: boolean;
}

export function ChatInput({ onSend, onStop, isGenerating, placeholder, autoFocus, allowImages }: ChatInputProps) {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = () => {
    const text = value.trim();
    if ((!text && !attachments.length) || isGenerating || uploading) return;
    onSend(text, attachments.length ? attachments : undefined);
    setValue("");
    setAttachments([]);
    setUploadError("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const handleInput = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  };

  const uploadFile = async (file: File) => {
    setUploadError("");
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Upload failed.");
        return;
      }
      setAttachments((prev) => [...prev, { url: data.url, mimeType: data.mimeType, name: data.name }]);
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="border-t border-[var(--border)] bg-[var(--surface)] p-4">
      {attachments.length > 0 && (
        <div className="mx-auto mb-2 flex max-w-3xl flex-wrap gap-2">
          {attachments.map((att, i) => (
            <div key={att.url} className="relative h-16 w-16 overflow-hidden rounded-lg border border-[var(--border)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={att.url} alt={att.name} className="h-full w-full object-cover" />
              <button
                onClick={() => setAttachments((prev) => prev.filter((_, j) => j !== i))}
                className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"
                aria-label="Remove image"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
      {uploadError && (
        <p className="mx-auto mb-2 max-w-3xl text-xs text-red-600 dark:text-red-400">{uploadError}</p>
      )}

      <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 shadow-sm focus-within:border-brand-400">
        {allowImages && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) uploadFile(f);
              }}
            />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading || isGenerating}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text)] disabled:opacity-40"
              aria-label="Attach image"
              title="Attach image (sign in required)"
            >
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <Paperclip size={16} />}
            </button>
          </>
        )}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            handleInput();
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? "Ask anything, or paste text for help…"}
          rows={1}
          autoFocus={autoFocus}
          className="max-h-[200px] flex-1 resize-none bg-transparent text-[15px] outline-none placeholder:text-[var(--text-muted)]"
          aria-label="Message input"
        />
        {isGenerating ? (
          <button
            onClick={onStop}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-500 text-white transition hover:bg-red-600"
            aria-label="Stop generating"
          >
            <Square size={14} fill="currentColor" />
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={(!value.trim() && !attachments.length) || uploading}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:opacity-40"
            aria-label="Send message"
          >
            <Send size={16} />
          </button>
        )}
      </div>
      <p className="mx-auto mt-2 max-w-3xl text-center text-xs text-[var(--text-muted)]">
        ChatLume can make mistakes. Verify important information.
        {allowImages && " · Image upload requires sign-in"}
      </p>
    </div>
  );
}
