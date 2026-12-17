"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail, RefreshCw } from "lucide-react";

interface CodeEntryProps {
  email: string;
  purpose: "login" | "signup";
  name?: string;
  password?: string;
  onBack: () => void;
}

export function CodeEntry({ email, purpose, name, password, onBack }: CodeEntryProps) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resendIn, setResendIn] = useState(30);
  const [resending, setResending] = useState(false);
  const [devCode, setDevCode] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const requestCode = async () => {
    setResending(true);
    setError("");
    try {
      const res = await fetch("/api/auth/code/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          purpose,
          ...(purpose === "signup" ? { name, password } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send code.");
        return;
      }
      if (data.devCode) setDevCode(data.devCode);
      setResendIn(30);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setResending(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6 || verifying) return;
    setVerifying(true);
    setError("");
    try {
      const res = await fetch("/api/auth/code/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed.");
        setCode("");
        inputRef.current?.focus();
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <form onSubmit={verify} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <div className="mb-5 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 dark:bg-brand-950/50">
          <Mail size={20} className="text-brand-600" />
        </div>
        <h2 className="text-lg font-semibold">Check your email</h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          We sent a 6-digit code to <span className="font-medium text-[var(--text)]">{email}</span>
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300" role="alert">
          {error}
        </div>
      )}

      <label className="mb-1 block text-sm font-medium" htmlFor="code">Verification code</label>
      <input
        ref={inputRef}
        id="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className="mb-4 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-brand-400"
        placeholder="••••••"
      />

      <button
        type="submit"
        disabled={code.length !== 6 || verifying}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-50"
      >
        {verifying ? "Verifying…" : "Verify & continue"}
        <ArrowRight size={16} />
      </button>

      <div className="mt-4 text-center text-sm text-[var(--text-secondary)]">
        {resendIn > 0 ? (
          <span>Resend code in {resendIn}s</span>
        ) : (
          <button
            type="button"
            onClick={requestCode}
            disabled={resending}
            className="inline-flex items-center gap-1.5 font-medium text-brand-600 hover:underline disabled:opacity-50 dark:text-brand-400"
          >
            <RefreshCw size={13} className={resending ? "animate-spin" : ""} />
            {resending ? "Sending…" : "Resend code"}
          </button>
        )}
      </div>

      {devCode && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
          Dev mode (no SMTP): your code is <span className="font-bold">{devCode}</span>
        </p>
      )}

      <button
        type="button"
        onClick={onBack}
        className="mt-4 w-full text-center text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        ← Use a different email
      </button>
    </form>
  );
}
