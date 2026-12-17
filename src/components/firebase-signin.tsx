"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  isFirebaseConfigured,
  signInWithGoogle,
  type FirebaseConfig,
} from "@/lib/firebase-client";

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}

export function FirebaseSignIn() {
  const router = useRouter();
  const [config, setConfig] = useState<FirebaseConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/firebase/config")
      .then((r) => r.json())
      .then((d) => setConfig(d))
      .catch(() => setConfig(null));
  }, []);

  if (!config || !isFirebaseConfigured(config)) {
    return (
      <p className="rounded-lg border border-dashed border-[var(--border)] px-4 py-2.5 text-center text-xs text-[var(--text-muted)]">
        Google sign-in activates once Firebase keys are added to .env
      </p>
    );
  }

  const handleClick = async () => {
    setError("");
    setLoading(true);
    try {
      const idToken = await signInWithGoogle(config);
      const res = await fetch("/api/auth/firebase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Google sign-in failed.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/popup-closed-by-user") return;
      setError("Google sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        onClick={handleClick}
        disabled={loading}
        className="flex w-full items-center justify-center gap-3 rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-60 dark:bg-[#1f1f1f] dark:text-gray-200 dark:hover:bg-[#2a2a2a]"
      >
        <GoogleLogo />
        {loading ? "Signing in…" : "Sign in with Google"}
      </button>
      {error && (
        <p className="mt-2 text-center text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
