import { put } from "@vercel/blob";
import type { CoverStore } from "../../repository";

const contentTypes: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" };

/**
 * Cover images in Vercel Blob (public store). Each upload gets its own URL, so
 * earlier versions of a story keep pointing at the cover they had.
 */
export function createBlobCoverStore(token: string): CoverStore {
  return {
    async save(storyId, image) {
      const contentType = contentTypes[image.extension];
      if (!contentType) throw new Error("Unsupported image type.");
      const { url } = await put(`covers/${storyId}.${image.extension}`, Buffer.from(image.bytes), {
        access: "public",
        addRandomSuffix: true,
        contentType,
        token,
      });
      return { src: url, width: image.width, height: image.height };
    },
  };
}
