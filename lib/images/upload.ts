import "server-only";
import { imageSize } from "image-size";
import type { UploadedImage } from "./store";

const EXTENSIONS: Record<string, string> = { jpg: "jpg", png: "png", webp: "webp" };

export type ImageCheck = { ok: true; image: UploadedImage } | { ok: false; message: string };

interface Limits {
  /** What the picture is for, used in the messages ("cover", "portrait"). */
  what: string;
  maxBytes?: number;
  minSize?: number;
}

/** Checks an upload by its actual bytes, not the file name or the browser's claimed type. */
export async function readImageUpload(file: File, { what, maxBytes = 3 * 1024 * 1024, minSize = 300 }: Limits): Promise<ImageCheck> {
  const maxMb = Math.round(maxBytes / (1024 * 1024));
  if (file.size > maxBytes) return { ok: false, message: `A ${what} can be up to ${maxMb} MB. Export a smaller version and try again.` };
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    const { type, width, height } = imageSize(bytes);
    const extension = type ? EXTENSIONS[type] : undefined;
    if (!extension || !width || !height) return { ok: false, message: `Use a JPEG, PNG or WebP image for the ${what}.` };
    if (width < minSize || height < minSize) {
      return { ok: false, message: `The ${what} is too small. Use an image at least ${minSize} pixels on each side.` };
    }
    return { ok: true, image: { bytes, extension, width, height } };
  } catch {
    return { ok: false, message: "That file isn't an image we can read. Use a JPEG, PNG or WebP." };
  }
}
