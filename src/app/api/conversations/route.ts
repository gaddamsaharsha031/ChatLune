import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readDb, updateDb, uid } from "@/lib/db";
import type { Conversation } from "@/lib/types";

export async function GET() {
  const user = await getCurrentUser();
  const db = await readDb();
  const convos = db.conversations
    .filter((c) => c.userId === (user?.id ?? null))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((c) => ({
      id: c.id,
      title: c.title,
      model: c.model,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      messageCount: c.messages.length,
      preview: c.messages[c.messages.length - 1]?.content.slice(0, 80) ?? "",
    }));
  return NextResponse.json({ conversations: convos });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  const body = await req.json().catch(() => ({}));
  const title = typeof body.title === "string" && body.title.trim() ? body.title.trim() : "New chat";

  const convo: Conversation = {
    id: uid(),
    userId: user?.id ?? null,
    title,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [],
  };

  await updateDb((db) => {
    db.conversations.push(convo);
  });

  return NextResponse.json({ conversation: convo });
}
