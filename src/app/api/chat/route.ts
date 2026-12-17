import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readDb, updateDb, uid } from "@/lib/db";
import { buildMessages } from "@/lib/ai/systemPrompt";
import { chatWithFallback, getModelName, ProviderError } from "@/lib/ai";
import type { Message } from "@/lib/types";
import type { ChatImage } from "@/lib/ai/types";
import { readFile } from "fs/promises";
import path from "path";
import { generateImage } from "@/lib/ai/imageGen";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();

  let body: {
    conversationId?: string;
    message?: string;
    regenerate?: boolean;
    attachments?: { url: string; mimeType: string }[];
  };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request body." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { conversationId, message, regenerate, attachments } = body;

  if (!conversationId) {
    return new Response(JSON.stringify({ error: "conversationId is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const db = await readDb();
  const convo = db.conversations.find(
    (c) => c.id === conversationId && c.userId === (user?.id ?? null)
  );
  if (!convo) {
    return new Response(JSON.stringify({ error: "Conversation not found." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Load attached images (signed-in users only)
  let chatImages: ChatImage[] | undefined;
  let storedAttachments: Message["attachments"];
  if (attachments?.length) {
    if (!user) {
      return new Response(
        JSON.stringify({ error: "You must be signed in to send images." }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }
    chatImages = [];
    storedAttachments = [];
    for (const att of attachments.slice(0, 4)) {
      if (!att.url.startsWith("/uploads/")) continue;
      try {
        const filePath = path.join(process.cwd(), "public", att.url);
        const buf = await readFile(filePath);
        chatImages.push({ mimeType: att.mimeType, data: buf.toString("base64") });
        storedAttachments.push({ type: "image", url: att.url, mimeType: att.mimeType });
      } catch {
        // skip unreadable file
      }
    }
    if (!chatImages.length) chatImages = undefined;
  }

  // For regenerate: drop the last assistant message and re-answer the last user message
  let userText = "";
  if (regenerate) {
    const lastUser = [...convo.messages].reverse().find((m) => m.role === "user");
    if (!lastUser) {
      return new Response(JSON.stringify({ error: "Nothing to regenerate." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    userText = lastUser.content;
    // Remove trailing assistant messages after that user message
    const lastUserIdx = convo.messages.lastIndexOf(lastUser);
    convo.messages = convo.messages.slice(0, lastUserIdx + 1);
  } else {
    if (!message || typeof message !== "string" || !message.trim()) {
      return new Response(JSON.stringify({ error: "Message is required." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    userText = message.trim();
    if (userText.length > 50000) {
      return new Response(JSON.stringify({ error: "Message is too long (max 50,000 characters)." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    convo.messages.push({
      id: uid(),
      role: "user",
      content: userText,
      createdAt: new Date().toISOString(),
      ...(storedAttachments?.length ? { attachments: storedAttachments } : {}),
    });
  }

  // Auto-title from first user message
  if (convo.messages.filter((m) => m.role === "user").length === 1) {
    convo.title = userText.slice(0, 60) + (userText.length > 60 ? "…" : "");
  }

  const history = convo.messages
    .filter((m) => m.role !== "assistant" || m.id !== convo.messages[convo.messages.length - 1]?.id)
    .slice(0, -1) // exclude the user message we just added (it's appended below by buildMessages)
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  // For regenerate, history already ends at the user message; buildMessages appends userText again.
  // To avoid duplication, strip a trailing user message identical to userText.
  while (history.length && history[history.length - 1].role === "user" && history[history.length - 1].content === userText) {
    history.pop();
  }

  const prefs = user?.preferences;
  const aiMessages = buildMessages(history, userText, prefs, chatImages);

  const assistantId = uid();
  const modelName = getModelName();
  let fullResponse = "";

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      send({ type: "meta", conversationId: convo.id, assistantId, model: modelName });

      try {
        for await (const { token } of chatWithFallback(aiMessages, {
          signal: req.signal,
        })) {
          fullResponse += token;
          send({ type: "token", content: token });
        }

        // Check for image generation requests in the response
        const imageRequests = [...fullResponse.matchAll(/\[GENERATE_IMAGE:\s*([^\]]+)\]/g)].map(
          (m) => m[1].trim()
        );
        const displayContent = fullResponse.replace(/\[GENERATE_IMAGE:\s*[^\]]+\]/g, "").trim();
        const generatedImages: { type: "image"; url: string; mimeType: string }[] = [];

        for (const imgPrompt of imageRequests.slice(0, 2)) {
          try {
            send({ type: "image_status", status: "generating" });
            const img = await generateImage(imgPrompt);
            if (img) {
              generatedImages.push({ type: "image", url: img.url, mimeType: img.mimeType });
              send({ type: "image", url: img.url, mimeType: img.mimeType });
            }
          } catch (imgErr) {
            console.error("In-chat image generation failed:", imgErr);
          }
        }

        // Persist assistant message
        const assistantMsg: Message = {
          id: assistantId,
          role: "assistant",
          content: displayContent || fullResponse,
          createdAt: new Date().toISOString(),
          model: modelName,
          ...(generatedImages.length ? { attachments: generatedImages } : {}),
        };

        await updateDb((d) => {
          const c = d.conversations.find((x) => x.id === convo.id);
          if (c) {
            c.messages.push(assistantMsg);
            c.updatedAt = new Date().toISOString();
            if (c.title === "New chat" && userText) {
              c.title = userText.slice(0, 60) + (userText.length > 60 ? "…" : "");
            }
          }
        });

        send({ type: "done", messageId: assistantId });
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          // Client disconnected / stopped — still save partial response
          if (fullResponse) {
            await updateDb((d) => {
              const c = d.conversations.find((x) => x.id === convo.id);
              if (c) {
                c.messages.push({
                  id: assistantId,
                  role: "assistant",
                  content: fullResponse + "\n\n*[Response stopped]*",
                  createdAt: new Date().toISOString(),
                  model: modelName,
                });
                c.updatedAt = new Date().toISOString();
              }
            });
          }
          send({ type: "stopped" });
        } else {
          const message =
            err instanceof ProviderError
              ? err.message
              : "Something went wrong while generating a response. Please try again.";
          console.error("Chat error:", err);
          send({ type: "error", message });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
