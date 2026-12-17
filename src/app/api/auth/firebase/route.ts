import { NextRequest, NextResponse } from "next/server";
import { createSession, findUserByEmail, createUser, hashPassword } from "@/lib/auth";
import { uid, updateDb } from "@/lib/db";

interface FirebaseUser {
  localId: string;
  email: string;
  displayName?: string;
  emailVerified?: boolean;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) {
    return NextResponse.json(
      { error: "Google sign-in is not configured. Set Firebase env vars in .env" },
      { status: 503 }
    );
  }

  const { idToken } = await req.json();
  if (!idToken || typeof idToken !== "string") {
    return NextResponse.json({ error: "Missing ID token." }, { status: 400 });
  }

  // Verify the Firebase ID token via Identity Toolkit
  let userInfo: FirebaseUser;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) {
      return NextResponse.json({ error: "Invalid Google credential." }, { status: 401 });
    }
    const data = await res.json();
    userInfo = data.users?.[0];
    if (!userInfo?.email) {
      return NextResponse.json({ error: "No email in Google account." }, { status: 401 });
    }
  } catch {
    return NextResponse.json({ error: "Could not verify Google credential." }, { status: 502 });
  }

  const email = userInfo.email.toLowerCase();
  const name = userInfo.displayName || email.split("@")[0];

  let user = await findUserByEmail(email);
  if (!user) {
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
