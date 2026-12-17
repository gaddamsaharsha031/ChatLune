import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { uid } from "@/lib/db";
import { uploadsDir, uploadUrl } from "@/lib/uploads";

const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";

/**
 * Generate an image with Gemini's image model and store it in uploads.
 * Returns the public URL and mime type, or null if the model returned no image.
 */
export async function generateImage(
  prompt: string
): Promise<{ url: string; mimeType: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      }),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Image generation failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const json = await res.json();
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  const imagePart = parts.find(
    (p: { inlineData?: { data?: string; mimeType?: string } }) => p.inlineData?.data
  );
  if (!imagePart?.inlineData?.data) return null;

  const { data: b64, mimeType } = imagePart.inlineData;
  const ext = mimeType?.includes("png") ? "png" : mimeType?.includes("webp") ? "webp" : "jpg";
  const filename = `gen-${uid()}.${ext}`;
  const dir = uploadsDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), Buffer.from(b64, "base64"));

  return { url: uploadUrl(filename), mimeType: mimeType ?? `image/${ext}` };
}
