# ChatLume Assistant

A premium AI assistant platform — chat, writing, study, coding help, and more. Purple-themed, dark/light mode, mobile responsive.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:3000 — you can chat as a guest immediately.

## AI provider setup

The app uses a modular provider layer (`src/lib/ai/`). Default is **Ollama** (local, no API key):

```bash
# Install Ollama: https://ollama.com
ollama pull llama3.1
ollama serve   # if not already running
```

### Using Google Gemini instead

1. Get a free key at https://aistudio.google.com
2. Copy `.env.example` to `.env` and set:
   ```
   AI_PROVIDER=gemini
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-2.0-flash
   ```
3. Restart the dev server. The key stays server-side only — never exposed to the browser.

### Environment variables

| Variable | Purpose |
|---|---|
| `AUTH_SECRET` | JWT session signing (required in production) |
| `AI_PROVIDER` | `ollama` or `gemini` |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | Ollama endpoint and model |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Gemini credentials (server-only) |
| `FALLBACK_AI_PROVIDER` | Optional fallback if primary fails |

## Features (Phase 1)

- AI chat with streaming responses, stop/retry/regenerate
- Markdown rendering, syntax-highlighted code blocks, copy buttons
- Conversation management: create, search, rename, delete
- Guest mode + email/password auth (sign-up, login, logout, password reset)
- Settings: profile, theme, AI preferences
- Dark/light/system theme
- Modular AI provider layer with fallback support
- Accuracy-focused system prompt (no invented facts, honest about uncertainty)

## Development

```bash
npm run dev      # dev server
npm run build    # production build
npm run lint     # eslint
npm test         # vitest unit tests
```

Data is stored in `data/db.json` (gitignored) — swap for a real database before production.
