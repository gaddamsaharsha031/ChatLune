import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateDb } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      preferences: user.preferences ?? {},
    },
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const body = await req.json();
  const updates: { name?: string; preferences?: Record<string, string> } = {};

  if (typeof body.name === "string" && body.name.trim()) {
    updates.name = body.name.trim().slice(0, 50);
  }
  if (body.preferences && typeof body.preferences === "object") {
    updates.preferences = {};
    if (["concise", "detailed"].includes(body.preferences.answerLength)) {
      updates.preferences.answerLength = body.preferences.answerLength;
    }
    if (["default", "formal", "casual"].includes(body.preferences.tone)) {
      updates.preferences.tone = body.preferences.tone;
    }
  }

  let updated: import("@/lib/types").User | undefined;
  await updateDb((db) => {
    const u = db.users.find((x) => x.id === user.id);
    if (!u) return;
    if (updates.name) u.name = updates.name;
    u.preferences = { ...(u.preferences ?? {}), ...(updates.preferences ?? {}) };
    updated = { ...u };
  });

  if (!updated) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({
    user: {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      createdAt: updated.createdAt,
      preferences: updated.preferences ?? {},
    },
  });
}
