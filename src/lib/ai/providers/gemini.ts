import type { AIProvider, ChatMessage, ProviderStatus } from "../types";
import { ProviderError } from "../types";

/**
 * Google Gemini provider via the official REST API (server-side only).
 * Get a free key at https://aistudio.google.com and set GEMINI_API_KEY.
 * Docs: https://ai.google.dev/gemini-api/docs
 */
export class GeminiProvider implements AIProvider {
  name = "gemini";
  private apiKey: string;
  private model: string;

  constructor(apiKey?: string, model?: string) {
    this.apiKey = apiKey || process.env.GEMINI_API_KEY || "";
    this.model = model || process.env.GEMINI_MODEL || "gemini-2.0-flash";
  }

  get configured(): boolean {
    return this.apiKey.length > 0;
  }

  async *chat(
    messages: ChatMessage[],
    options?: { temperature?: number; signal?: AbortSignal }
  ): AsyncGenerator<string, void, unknown> {
    if (!this.configured) {
      throw new ProviderError(
        "Gemini is not configured. Set GEMINI_API_KEY in your .env file.",
        "not_configured"
      );
    }

    // Map messages to Gemini format (system instruction handled separately)
    const systemMsg = messages.find((m) => m.role === "system");
    const contents = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [
          { text: m.content },
          ...(m.images ?? []).map((img) => ({
            inline_data: { mime_type: img.mimeType, data: img.data },
          })),
        ],
      }));

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:streamGenerateContent?alt=sse&key=${this.apiKey}`;

    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          ...(systemMsg
            ? { systemInstruction: { parts: [{ text: systemMsg.content }] } }
            : {}),
          generationConfig: { temperature: options?.temperature ?? 0.7 },
          tools: [{ google_search: {} }],
        }),
        signal: options?.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
      throw new ProviderError("Network error reaching Gemini API", "network");
    }

    if (res.status === 401 || res.status === 403) {
      throw new ProviderError("Invalid Gemini API key", "invalid_key");
    }
    if (res.status === 429) {
      throw new ProviderError("Gemini rate limit reached. Try again shortly.", "rate_limit");
    }
    if (!res.ok) {
      throw new ProviderError(`Gemini error ${res.status}: ${await res.text()}`, "unknown");
    }
    if (!res.body) throw new ProviderError("Empty response stream from Gemini", "unknown");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) yield text;
          } catch {
            // skip malformed chunk
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  async healthCheck(): Promise<ProviderStatus> {
    if (!this.configured) {
      return {
        provider: this.name,
        model: this.model,
        configured: false,
        healthy: false,
        error: "GEMINI_API_KEY not set",
      };
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.model}?key=${this.apiKey}`,
        { signal: AbortSignal.timeout(5000) }
      );
      return {
        provider: this.name,
        model: this.model,
        configured: true,
        healthy: res.ok,
        error: res.ok ? undefined : `HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        provider: this.name,
        model: this.model,
        configured: true,
        healthy: false,
        error: err instanceof Error ? err.message : "unreachable",
      };
    }
  }
}
