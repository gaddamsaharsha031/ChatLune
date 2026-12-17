import fs from "fs";
import path from "path";
import type { Database } from "./types";

// Vercel serverless has a read-only filesystem — use /tmp there.
// Note: /tmp is ephemeral, so data resets between deployments/instances on Vercel.
const DATA_DIR = process.env.VERCEL
  ? "/tmp/chatlume-data"
  : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

const EMPTY_DB: Database = {
  users: [],
  sessions: [],
  conversations: [],
  passwordResets: [],
  emailCodes: [],
};

function ensureDb(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(EMPTY_DB, null, 2));
  }
}

export function readDb(): Database {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    const db = JSON.parse(raw) as Database;
    if (!db.emailCodes) db.emailCodes = [];
    return db;
  } catch {
    return { ...EMPTY_DB };
  }
}

export function writeDb(db: Database): void {
  ensureDb();
  const tmp = DB_PATH + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

export function updateDb(mutator: (db: Database) => void): Database {
  const db = readDb();
  mutator(db);
  writeDb(db);
  return db;
}

export function uid(): string {
  return crypto.randomUUID();
}
