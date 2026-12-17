import { neon } from "@neondatabase/serverless";
import fs from "fs/promises";
import path from "path";
import type { Database } from "./types";

// Production: Neon Postgres (set DATABASE_URL).
// Local dev without DATABASE_URL: JSON file fallback.
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

const EMPTY_DB: Database = {
  users: [],
  sessions: [],
  conversations: [],
  passwordResets: [],
  emailCodes: [],
};

let tableReady = false;

async function ensureTable(): Promise<void> {
  if (!sql || tableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS chatlume_state (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  tableReady = true;
}

function normalize(db: Database): Database {
  if (!db.emailCodes) db.emailCodes = [];
  if (!db.passwordResets) db.passwordResets = [];
  return db;
}

async function readFileDb(): Promise<Database> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(DB_PATH, "utf-8");
    return normalize(JSON.parse(raw) as Database);
  } catch {
    return { ...EMPTY_DB };
  }
}

async function writeFileDb(db: Database): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = DB_PATH + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, DB_PATH);
}

export async function readDb(): Promise<Database> {
  if (!sql) return readFileDb();
  await ensureTable();
  const rows = await sql`SELECT data FROM chatlume_state WHERE id = 'main'`;
  const data = rows[0]?.data as Database | undefined;
  if (!data) return { ...EMPTY_DB };
  return normalize(data);
}

export async function writeDb(db: Database): Promise<void> {
  if (!sql) {
    await writeFileDb(db);
    return;
  }
  await ensureTable();
  await sql`
    INSERT INTO chatlume_state (id, data, updated_at)
    VALUES ('main', ${JSON.stringify(db)}::jsonb, now())
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
  `;
}

export async function updateDb(
  mutator: (db: Database) => void
): Promise<Database> {
  const db = await readDb();
  mutator(db);
  await writeDb(db);
  return db;
}

export function uid(): string {
  return crypto.randomUUID();
}
