import "server-only";
import { imageSize } from "image-size";

const MAX_BYTES = 3 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = { jpg: "jpg", png: "png", webp: "webp" };

export type CoverCheck =
  | { ok: true; image: { bytes: Uint8Array; extension: string; width: number; height: number } }
  | { ok: false; message: string };

/** Checks an uploaded cover by its actual bytes, not the name or the browser's claimed type. */
export async function readCoverImage(file: File): Promise<CoverCheck> {
  if (file.size > MAX_BYTES) return { ok: false, message: "Cover images can be up to 3 MB. Export a smaller version and try again." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const { type, width, height } = imageSize(bytes);
    const extension = type ? EXTENSIONS[type] : undefined;
    if (!extension || !width || !height) return { ok: false, message: "Use a JPEG, PNG or WebP image for the cover." };
    if (width < 300 || height < 300) return { ok: false, message: "The cover is too small. Use an image at least 300 pixels on each side." };
    return { ok: true, image: { bytes, extension, width, height } };
  } catch {
    return { ok: false, message: "That file isn't an image we can read. Use a JPEG, PNG or WebP." };
  }
}
