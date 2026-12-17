import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

function getOwnedConversation(id: string, userId: string | null) {
  const db = readDb();
  return db.conversations.find((c) => c.id === id && c.userId === userId);
}

export async function GET(_req: NextRequest, { params }: Params) {
  const user = await getCurrentUser();
  const { id } = await params;
  const convo = getOwnedConversation(id, user?.id ?? null);
  if (!convo) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  return NextResponse.json({ conversation: convo });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const user = await getCurrentUser();
  const { id } = await params;
  const body = await req.json();

  const db = readDb();
  const convo = db.conversations.find((c) => c.id === id && c.userId === (user?.id ?? null));
  if (!convo) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  if (typeof body.title === "string" && body.title.trim()) {
    convo.title = body.title.trim().slice(0, 100);
  }
  if (typeof body.model === "string") {
    convo.model = body.model;
  }
  convo.updatedAt = new Date().toISOString();

  updateDb((d) => {
    const idx = d.conversations.findIndex((c) => c.id === id);
    if (idx >= 0) d.conversations[idx] = convo;
  });

  return NextResponse.json({ conversation: convo });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const user = await getCurrentUser();
  const { id } = await params;

  const db = readDb();
  const exists = db.conversations.some((c) => c.id === id && c.userId === (user?.id ?? null));
  if (!exists) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  updateDb((d) => {
    d.conversations = d.conversations.filter(
      (c) => !(c.id === id && c.userId === (user?.id ?? null))
    );
  });

  return NextResponse.json({ ok: true });
}
