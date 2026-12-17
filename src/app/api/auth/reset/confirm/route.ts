import { NextRequest, NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { readDb, updateDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { token, password } = await req.json();
    if (!token || !password) {
      return NextResponse.json({ error: "Token and password are required." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }

    const db = await readDb();
    const reset = db.passwordResets.find(
      (r) => r.token === token && !r.used && new Date(r.expiresAt) > new Date()
    );
    if (!reset) {
      return NextResponse.json({ error: "This reset link is invalid or has expired." }, { status: 400 });
    }

    const passwordHash = await hashPassword(password);
    await updateDb((d) => {
      const user = d.users.find((u) => u.id === reset.userId);
      if (user) user.passwordHash = passwordHash;
      const r = d.passwordResets.find((x) => x.token === token);
      if (r) r.used = true;
      // Invalidate all sessions for this user
      d.sessions = d.sessions.filter((s) => s.userId !== reset.userId);
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Password reset confirm error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
