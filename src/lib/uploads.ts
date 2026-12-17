import path from "path";

// Vercel serverless has a read-only filesystem — store uploads in /tmp there
// and serve them via /api/uploads. Locally they go in public/uploads.
export function uploadsDir(): string {
  return process.env.VERCEL
    ? "/tmp/chatlume-uploads"
    : path.join(process.cwd(), "public", "uploads");
}

export function uploadUrl(filename: string): string {
  return process.env.VERCEL ? `/api/uploads/${filename}` : `/uploads/${filename}`;
}
