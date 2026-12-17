import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { readDb, updateDb } from "@/lib/db";
import { createSession, findUserByEmail, createUser } from "@/lib/auth";

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

const MAX_ATTEMPTS = 5;

export async function POST(req: NextRequest) {
  let body: { email?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();
  const code = body.code?.trim();

  if (!email || !code || !/^\d{6}$/.test(code)) {
    return NextResponse.json({ error: "Enter the 6-digit code from your email." }, { status: 400 });
  }

  const db = await readDb();
  const record = db.emailCodes.find((c) => c.email === email);

  if (!record) {
    return NextResponse.json({ error: "No code requested for this email. Request a new one." }, { status: 400 });
  }
  if (new Date(record.expiresAt) < new Date()) {
    await updateDb((d) => {
      d.emailCodes = d.emailCodes.filter((c) => c.email !== email);
    });
    return NextResponse.json({ error: "Code expired. Request a new one." }, { status: 400 });
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    await updateDb((d) => {
      d.emailCodes = d.emailCodes.filter((c) => c.email !== email);
    });
    return NextResponse.json({ error: "Too many attempts. Request a new code." }, { status: 429 });
  }
  if (hashCode(code) !== record.codeHash) {
    await updateDb((d) => {
      const c = d.emailCodes.find((x) => x.email === email);
      if (c) c.attempts += 1;
    });
    return NextResponse.json({ error: "Incorrect code. Try again." }, { status: 400 });
  }

  // Success — remove code
  await updateDb((d) => {
    d.emailCodes = d.emailCodes.filter((c) => c.email !== email);
  });

  let user;
  const existingUser = await findUserByEmail(email);
  if (record.purpose === "signup" && !existingUser) {
    const name = record.name || email.split("@")[0];
    const passwordHash = record.passwordHash || "";
    user = await createUser(email, name, passwordHash);
    await updateDb((d) => {
      const u = d.users.find((x) => x.id === user!.id);
      if (u) u.provider = "email";
    });
  } else {
    // Login — or signup for an email that already has an account:
    // always land on the SAME existing account.
    user = existingUser;
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
  }

  await createSession(user.id);

  return NextResponse.json({
    user: { id: user.id, email: user.email, name: user.name },
  });
}
