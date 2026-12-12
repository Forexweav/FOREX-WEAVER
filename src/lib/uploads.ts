import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomToken } from "./crypto";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type ImageKind = { ext: "png" | "jpg" | "webp"; mime: string };

/** Identify an image by its magic bytes. The client-supplied filename and MIME type are never trusted. */
export function sniffImage(buf: Buffer): ImageKind | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}

export class UploadError extends Error {}

export function uploadsDir() {
  return path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
}

/** Validates and stores an image under a random name. Returns the stored relative path. */
export async function saveImage(buf: Buffer, folder: "avatars" | "profit" | "feedback"): Promise<string> {
  if (buf.length === 0) throw new UploadError("The file is empty");
  if (buf.length > MAX_IMAGE_BYTES) throw new UploadError("Images must be 2 MB or smaller");
  const kind = sniffImage(buf);
  if (!kind) throw new UploadError("Only PNG, JPEG or WebP images are allowed");
  // Hook for malware scanning (e.g. ClamAV) before the file is persisted — see docs/SECURITY.md.
  const rel = `${folder}/${randomToken(16)}.${kind.ext}`;
  const abs = path.join(uploadsDir(), rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, buf, { mode: 0o640 });
  return rel;
}

function resolveSafe(rel: string): string {
  const abs = path.resolve(uploadsDir(), rel);
  if (!abs.startsWith(uploadsDir() + path.sep)) throw new UploadError("Invalid path");
  return abs;
}

export async function readImage(rel: string): Promise<{ data: Buffer; mime: string } | null> {
  try {
    const data = await readFile(resolveSafe(rel));
    const kind = sniffImage(data);
    return kind ? { data, mime: kind.mime } : null;
  } catch {
    return null;
  }
}

export async function deleteImage(rel: string | null | undefined) {
  if (!rel) return;
  try {
    await rm(resolveSafe(rel), { force: true });
  } catch {
    /* already gone */
  }
}
