import { NextRequest, NextResponse } from "next/server";
import { createSession, findUserByEmail, createUser } from "@/lib/auth";
import { hashPassword } from "@/lib/auth";
import { uid } from "@/lib/db";
import { updateDb } from "@/lib/db";

interface GoogleTokenInfo {
  aud: string;
  email: string;
  email_verified: string;
  name?: string;
  sub: string;
}

export async function POST(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      { error: "Google sign-in is not configured. Set GOOGLE_CLIENT_ID in .env" },
      { status: 503 }
    );
  }

  const { credential } = await req.json();
  if (!credential || typeof credential !== "string") {
    return NextResponse.json({ error: "Missing credential." }, { status: 400 });
  }

  // Verify the Google ID token via Google's tokeninfo endpoint
  let info: GoogleTokenInfo;
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!res.ok) {
      return NextResponse.json({ error: "Invalid Google credential." }, { status: 401 });
    }
    info = await res.json();
  } catch {
    return NextResponse.json({ error: "Could not verify Google credential." }, { status: 502 });
  }

  if (info.aud !== clientId) {
    return NextResponse.json({ error: "Credential audience mismatch." }, { status: 401 });
  }
  if (info.email_verified !== "true") {
    return NextResponse.json({ error: "Google email not verified." }, { status: 401 });
  }

  const email = info.email.toLowerCase();
  const name = info.name || email.split("@")[0];

  let user = await findUserByEmail(email);
  if (!user) {
    // Create account — random unusable password since login is via Google
    const randomHash = await hashPassword(uid() + uid());
    user = await createUser(email, name, randomHash);
    await updateDb((db) => {
      const u = db.users.find((x) => x.id === user!.id);
      if (u) u.provider = "google";
    });
  }

  await createSession(user.id);

  return NextResponse.json({
    user: { id: user.id, email: user.email, name: user.name },
  });
}
