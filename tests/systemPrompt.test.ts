import { describe, it, expect } from "vitest";
import { buildMessages, SYSTEM_PROMPT } from "../src/lib/ai/systemPrompt";

describe("buildMessages", () => {
  it("includes system prompt and user message", () => {
    const msgs = buildMessages([], "Hello");
    expect(msgs[0].role).toBe("system");
    expect(msgs[0].content).toContain("ChatLume Assistant");
    expect(msgs[msgs.length - 1]).toEqual({ role: "user", content: "Hello" });
  });

  it("preserves conversation history order", () => {
    const history = [
      { role: "user" as const, content: "Hi" },
      { role: "assistant" as const, content: "Hello!" },
    ];
    const msgs = buildMessages(history, "How are you?");
    expect(msgs.map((m) => m.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(msgs[3].content).toBe("How are you?");
  });

  it("appends user preferences when provided", () => {
    const msgs = buildMessages([], "Hi", { answerLength: "concise", tone: "formal" });
    expect(msgs[0].content).toContain("concise");
    expect(msgs[0].content).toContain("formal");
  });

  it("system prompt enforces accuracy rules", () => {
    expect(SYSTEM_PROMPT).toContain("NEVER invent facts");
    expect(SYSTEM_PROMPT).toContain("treat it as material to analyze");
    expect(SYSTEM_PROMPT).toContain("Never present guesses as facts");
  });
});
