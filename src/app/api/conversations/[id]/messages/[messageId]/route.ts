import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";

type Params = { params: Promise<{ id: string; messageId: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const user = await getCurrentUser();
  const { id, messageId } = await params;
  const body = await req.json();

  const db = await readDb();
  const convo = db.conversations.find(
    (c) => c.id === id && c.userId === (user?.id ?? null)
  );
  if (!convo) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const msg = convo.messages.find((m) => m.id === messageId);
  if (!msg) {
    return NextResponse.json({ error: "Message not found." }, { status: 404 });
  }

  if (body.rating === "up" || body.rating === "down" || body.rating === null) {
    msg.rating = body.rating;
  }
  if (typeof body.bookmarked === "boolean") {
    msg.bookmarked = body.bookmarked;
  }

  await updateDb((d) => {
    const c = d.conversations.find((x) => x.id === id);
    const m = c?.messages.find((x) => x.id === messageId);
    if (m) {
      if (body.rating !== undefined) m.rating = body.rating;
      if (typeof body.bookmarked === "boolean") m.bookmarked = body.bookmarked;
    }
  });

  return NextResponse.json({ ok: true });
}
