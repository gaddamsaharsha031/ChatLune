"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: Record<string, unknown>
          ) => void;
        };
      };
    };
  }
}

export function GoogleSignIn() {
  const router = useRouter();
  const btnRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [clientId, setClientId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/google/config")
      .then((r) => r.json())
      .then((d) => setClientId(d.clientId ?? null))
      .catch(() => setClientId(null));
  }, []);

  useEffect(() => {
    if (!clientId || !btnRef.current) return;

    const handleCredential = async (response: { credential: string }) => {
      setError("");
      try {
        const res = await fetch("/api/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credential: response.credential }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Google sign-in failed.");
          return;
        }
        router.push("/");
        router.refresh();
      } catch {
        setError("Network error. Please try again.");
      }
    };

    const init = () => {
      if (!window.google || !btnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleCredential,
      });
      window.google.accounts.id.renderButton(btnRef.current, {
        theme: "outline",
        size: "large",
        width: "100%",
        text: "continue_with",
        shape: "pill",
      });
    };

    if (window.google) {
      init();
    } else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = init;
      document.head.appendChild(script);
    }
  }, [clientId, router]);

  if (!clientId) {
    return (
      <p className="rounded-lg border border-dashed border-[var(--border)] px-4 py-2.5 text-center text-xs text-[var(--text-muted)]">
        Google sign-in is not configured yet (needs GOOGLE_CLIENT_ID in .env)
      </p>
    );
  }

  return (
    <div>
      <div ref={btnRef} className="flex justify-center" />
      {error && (
        <p className="mt-2 text-center text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
