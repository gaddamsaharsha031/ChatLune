import type { AIProvider, ProviderStatus } from "./types";
import { ProviderError } from "./types";
import { OllamaProvider } from "./providers/ollama";
import { GeminiProvider } from "./providers/gemini";

let providerInstance: AIProvider | null = null;
let fallbackInstance: AIProvider | null = null;

export function getProvider(): AIProvider {
  if (providerInstance) return providerInstance;
  const name = (process.env.AI_PROVIDER || "ollama").toLowerCase();
  providerInstance = createProvider(name);
  return providerInstance;
}

export function getFallbackProvider(): AIProvider | null {
  const name = process.env.FALLBACK_AI_PROVIDER;
  if (!name) return null;
  if (!fallbackInstance) fallbackInstance = createProvider(name.toLowerCase());
  return fallbackInstance;
}

function createProvider(name: string): AIProvider {
  switch (name) {
    case "gemini":
      return new GeminiProvider();
    case "ollama":
    default:
      return new OllamaProvider();
  }
}

export function getProviderName(): string {
  return (process.env.AI_PROVIDER || "ollama").toLowerCase();
}

export function getModelName(): string {
  const name = getProviderName();
  if (name === "gemini") return process.env.GEMINI_MODEL || "gemini-2.0-flash";
  return process.env.OLLAMA_MODEL || "llama3.1";
}

export async function* chatWithFallback(
  messages: Parameters<AIProvider["chat"]>[0],
  options?: Parameters<AIProvider["chat"]>[1]
): AsyncGenerator<{ token: string; provider: string; model: string }> {
  const primary = getProvider();
  const fallback = getFallbackProvider();

  try {
    for await (const token of primary.chat(messages, options)) {
      yield { token, provider: primary.name, model: getModelName() };
    }
    return;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    if (!fallback) throw err;
    // Fall through to fallback provider
  }

  const fb = fallback!;
  for await (const token of fb.chat(messages, options)) {
    yield { token, provider: fb.name, model: getModelName() };
  }
}

export async function providerHealth(): Promise<ProviderStatus[]> {
  const results: ProviderStatus[] = [];
  const primary = getProvider();
  if (primary.healthCheck) results.push(await primary.healthCheck());
  const fb = getFallbackProvider();
  if (fb?.healthCheck) results.push(await fb.healthCheck());
  return results;
}

export { ProviderError };
