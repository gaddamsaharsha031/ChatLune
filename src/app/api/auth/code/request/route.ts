import { NextRequest, NextResponse } from "next/server";
import { createHash, randomInt } from "crypto";
import { readDb, updateDb } from "@/lib/db";
import { findUserByEmail, hashPassword } from "@/lib/auth";
import { sendSignInCode } from "@/lib/email";

const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

export async function POST(req: NextRequest) {
  let body: {
    email?: string;
    purpose?: "login" | "signup";
    name?: string;
    password?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email = body.email?.trim().toLowerCase();
  const purpose = body.purpose === "signup" ? "signup" : "login";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const existing = findUserByEmail(email);

  if (purpose === "login" && !existing) {
    return NextResponse.json(
      { error: "No account found with this email. Sign up instead." },
      { status: 404 }
    );
  }
  if (purpose === "signup" && existing) {
    return NextResponse.json(
      { error: "An account with this email already exists. Log in instead." },
      { status: 409 }
    );
  }

  let passwordHash: string | undefined;
  let displayName: string | undefined;
  if (purpose === "signup") {
    displayName = body.name?.trim();
    if (!displayName) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 });
    }
    if (!body.password || body.password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
    }
    passwordHash = await hashPassword(body.password);
  }

  // Rate limit: one code per 30s per email
  const db = readDb();
  const lastSent = db.emailCodes
    .filter((c) => c.email === email)
    .map((c) => new Date(c.expiresAt).getTime() - CODE_TTL_MS)
    .sort((a, b) => b - a)[0];
  if (lastSent && Date.now() - lastSent < RESEND_COOLDOWN_MS) {
    const wait = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - lastSent)) / 1000);
    return NextResponse.json(
      { error: `Please wait ${wait}s before requesting a new code.` },
      { status: 429 }
    );
  }

  const code = String(randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();

  updateDb((d) => {
    // Replace any existing codes for this email
    d.emailCodes = d.emailCodes.filter((c) => c.email !== email);
    d.emailCodes.push({
      email,
      codeHash: hashCode(code),
      purpose,
      name: displayName,
      passwordHash,
      expiresAt,
      attempts: 0,
    });
  });

  const sent = await sendSignInCode(email, code);

  const response: Record<string, unknown> = { ok: true, email };
  if (!sent && process.env.NODE_ENV !== "production") {
    // Dev-only fallback so local testing works without SMTP
    response.devCode = code;
  }
  return NextResponse.json(response);
}
