import { describe, it, expect, vi, afterEach } from "vitest";
import { OllamaProvider } from "../src/lib/ai/providers/ollama";
import { GeminiProvider } from "../src/lib/ai/providers/gemini";
import { ProviderError } from "../src/lib/ai/types";

describe("OllamaProvider", () => {
  afterEach(() => vi.restoreAllMocks());

  it("throws ProviderError when Ollama is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));
    const provider = new OllamaProvider("http://localhost:1", "test-model");
    const gen = provider.chat([{ role: "user", content: "hi" }]);
    await expect(gen.next()).rejects.toMatchObject({
      name: "ProviderError",
      code: "network",
    });
  });

  it("throws not_configured when model is missing (404)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("not found", { status: 404 }))
    );
    const provider = new OllamaProvider("http://localhost:11434", "missing-model");
    const gen = provider.chat([{ role: "user", content: "hi" }]);
    await expect(gen.next()).rejects.toMatchObject({ code: "not_configured" });
  });

  it("streams tokens from Ollama NDJSON response", async () => {
    const ndjson =
      '{"message":{"content":"Hello"}}\n{"message":{"content":" world"}}\n';
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(ndjson, {
          status: 200,
          headers: { "Content-Type": "application/x-ndjson" },
        })
      )
    );
    const provider = new OllamaProvider("http://localhost:11434", "llama3.1");
    const tokens: string[] = [];
    for await (const t of provider.chat([{ role: "user", content: "hi" }])) {
      tokens.push(t);
    }
    expect(tokens.join("")).toBe("Hello world");
  });
});

describe("GeminiProvider", () => {
  afterEach(() => vi.restoreAllMocks());

  it("throws not_configured without API key", async () => {
    const provider = new GeminiProvider("", "gemini-2.0-flash");
    const gen = provider.chat([{ role: "user", content: "hi" }]);
    await expect(gen.next()).rejects.toMatchObject({ code: "not_configured" });
  });

  it("maps 429 to rate_limit error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("quota", { status: 429 }))
    );
    const provider = new GeminiProvider("fake-key", "gemini-2.0-flash");
    const gen = provider.chat([{ role: "user", content: "hi" }]);
    await expect(gen.next()).rejects.toMatchObject({ code: "rate_limit" });
  });

  it("maps 401 to invalid_key error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("unauthorized", { status: 401 }))
    );
    const provider = new GeminiProvider("bad-key", "gemini-2.0-flash");
    const gen = provider.chat([{ role: "user", content: "hi" }]);
    await expect(gen.next()).rejects.toMatchObject({ code: "invalid_key" });
  });
});

describe("ProviderError", () => {
  it("carries an error code", () => {
    const err = new ProviderError("test", "rate_limit");
    expect(err.code).toBe("rate_limit");
    expect(err.message).toBe("test");
  });
});
