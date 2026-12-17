import { NextRequest, NextResponse } from "next/server";
import { findUserByEmail } from "@/lib/auth";
import { updateDb, uid } from "@/lib/db";

// Requests a password reset. In production this would email a link.
// In development, the reset token is returned in the response so the
// flow can be tested without an email provider.
export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json();
    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const user = await findUserByEmail(email);
    // Always return success to avoid leaking which emails are registered
    if (!user) {
      return NextResponse.json({ ok: true });
    }

    const token = uid();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    await updateDb((db) => {
      db.passwordResets.push({ token, userId: user.id, expiresAt, used: false });
    });

    const isDev = process.env.NODE_ENV !== "production";
    return NextResponse.json({
      ok: true,
      ...(isDev ? { devResetToken: token, devResetUrl: `/reset-password?token=${token}` } : {}),
    });
  } catch (err) {
    console.error("Password reset request error:", err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
