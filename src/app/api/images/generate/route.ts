import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { uid } from "@/lib/db";
import { uploadsDir, uploadUrl } from "@/lib/uploads";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "You must be signed in to generate images." }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Image generation is not configured." }, { status: 503 });
  }

  const { prompt } = await req.json();
  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
  }
  if (prompt.length > 2000) {
    return NextResponse.json({ error: "Prompt is too long." }, { status: 400 });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL}:generateContent?key=${apiKey}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt.trim() }] }],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
        },
      }),
    });
  } catch {
    return NextResponse.json({ error: "Network error reaching image service." }, { status: 502 });
  }

  if (res.status === 429) {
    return NextResponse.json({ error: "Rate limit reached. Try again shortly." }, { status: 429 });
  }
  if (!res.ok) {
    return NextResponse.json({ error: `Image generation failed (${res.status}).` }, { status: 502 });
  }

  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find((p: { inlineData?: { data?: string; mimeType?: string } }) => p.inlineData?.data);

  if (!imagePart?.inlineData?.data) {
    const textPart = parts.find((p: { text?: string }) => p.text)?.text;
    return NextResponse.json(
      { error: textPart || "The model did not return an image. Try a different prompt." },
      { status: 422 }
    );
  }

  const { data: b64, mimeType } = imagePart.inlineData;
  const ext = mimeType?.includes("png") ? "png" : mimeType?.includes("webp") ? "webp" : "jpg";
  const filename = `gen-${uid()}.${ext}`;
  const dir = uploadsDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), Buffer.from(b64, "base64"));

  return NextResponse.json({
    url: uploadUrl(filename),
    prompt: prompt.trim(),
  });
}
