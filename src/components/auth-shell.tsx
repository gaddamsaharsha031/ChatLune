import { Sparkles, MessageSquare, Image, GraduationCap, Code2 } from "lucide-react";

const FEATURES = [
  { icon: MessageSquare, text: "Smart chat with streaming answers" },
  { icon: Image, text: "Upload images and get visual analysis" },
  { icon: GraduationCap, text: "Study help, quizzes, and explanations" },
  { icon: Code2, text: "Code help, debugging, and reviews" },
];

export function AuthShell({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex min-h-screen">
      {/* Visual panel */}
      <div className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-400/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-16 h-[28rem] w-[28rem] rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="pointer-events-none absolute left-1/3 top-1/2 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />

        {/* Grid pattern overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <Sparkles size={22} className="text-white" />
          </div>
          <span className="text-xl font-bold text-white">ChatLume</span>
        </div>

        <div className="relative">
          <h2 className="max-w-md text-4xl font-bold leading-tight text-white">
            Your AI assistant for everything.
          </h2>
          <p className="mt-4 max-w-md text-lg text-brand-100">
            Ask questions, paste documents, upload images, study smarter, and write better — all in one place.
          </p>
          <ul className="mt-8 space-y-4">
            {FEATURES.map((f) => (
              <li key={f.text} className="flex items-center gap-3 text-white/90">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 backdrop-blur">
                  <f.icon size={17} />
                </span>
                <span className="text-sm font-medium">{f.text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-brand-200">
          Powered by Google Gemini · Free to start
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center bg-gradient-to-br from-brand-50 via-white to-brand-100 px-4 py-12 dark:from-brand-950 dark:via-[#0f0d1a] dark:to-brand-900/30 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 flex flex-col items-center lg:hidden">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg">
              <Sparkles size={28} className="text-white" />
            </div>
          </div>
          <h1 className="text-center text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-center text-sm text-[var(--text-secondary)]">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
