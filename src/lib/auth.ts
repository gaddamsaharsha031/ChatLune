import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { readDb, updateDb, uid } from "./db";
import type { User, Session } from "./types";

const SESSION_COOKIE = "chatlume_session";
const SESSION_DAYS = 365; // stay logged in for a year

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret === "change-me-to-a-long-random-string") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET must be set in production");
    }
    return new TextEncoder().encode("dev-only-insecure-secret");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string): Promise<string> {
  const token = await new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(getSecret());

  const expiresAt = new Date(
    Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  await updateDb((db) => {
    db.sessions.push({ token, userId, expiresAt });
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });

  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await updateDb((db) => {
      db.sessions = db.sessions.filter((s) => s.token !== token);
    });
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecret());
    const userId = payload.userId as string;

    const db = await readDb();
    const session = db.sessions.find(
      (s: Session) => s.token === token && new Date(s.expiresAt) > new Date()
    );
    if (!session) return null;

    return db.users.find((u) => u.id === userId) ?? null;
  } catch {
    return null;
  }
}

export async function findUserByEmail(
  email: string
): Promise<User | undefined> {
  return (await readDb()).users.find(
    (u) => u.email.toLowerCase() === email.toLowerCase()
  );
}

export async function createUser(
  email: string,
  name: string,
  passwordHash: string
): Promise<User> {
  const user: User = {
    id: uid(),
    email: email.toLowerCase(),
    name,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  await updateDb((db) => {
    db.users.push(user);
  });
  return user;
}
