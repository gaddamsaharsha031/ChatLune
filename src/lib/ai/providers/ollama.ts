import type { AIProvider, ChatMessage, ProviderStatus } from "../types";
import { ProviderError } from "../types";

/**
 * Ollama provider — local, no API key required.
 * Docs: https://github.com/ollama/ollama/blob/main/docs/api.md
 */
export class OllamaProvider implements AIProvider {
  name = "ollama";
  private baseUrl: string;
  private model: string;
  private apiKey?: string;

  constructor(baseUrl?: string, model?: string) {
    this.baseUrl = (baseUrl || process.env.OLLAMA_BASE_URL || "http://localhost:11434").replace(/\/$/, "");
    this.model = model || process.env.OLLAMA_MODEL || "llama3.1";
    this.apiKey = process.env.OLLAMA_API_KEY || undefined;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (this.apiKey) h["Authorization"] = `Bearer ${this.apiKey}`;
    return h;
  }

  async *chat(
    messages: ChatMessage[],
    options?: { temperature?: number; signal?: AbortSignal }
  ): AsyncGenerator<string, void, unknown> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({
          model: this.model,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
          stream: true,
          options: { temperature: options?.temperature ?? 0.7 },
        }),
        signal: options?.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
      throw new ProviderError(
        `Cannot reach Ollama at ${this.baseUrl}. Is Ollama running? (ollama serve)`,
        "network"
      );
    }

    if (!res.ok) {
      if (res.status === 404) {
        throw new ProviderError(
          `Model "${this.model}" not found. Run: ollama pull ${this.model}`,
          "not_configured"
        );
      }
      throw new ProviderError(`Ollama error ${res.status}: ${await res.text()}`, "unknown");
    }

    if (!res.body) throw new ProviderError("Empty response stream from Ollama", "unknown");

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
          if (!line.trim()) continue;
          try {
            const json = JSON.parse(line);
            const token = json.message?.content;
            if (token) yield token;
          } catch {
            // partial JSON line, skip
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  async listModels(): Promise<string[]> {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.models ?? []).map((m: { name: string }) => m.name);
    } catch {
      return [];
    }
  }

  async healthCheck(): Promise<ProviderStatus> {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, {
        signal: AbortSignal.timeout(5000),
      });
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
