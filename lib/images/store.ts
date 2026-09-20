import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";

export interface UploadedImage {
  bytes: Uint8Array;
  extension: string;
  width: number;
  height: number;
}

export interface StoredImage {
  src: string;
  width: number;
  height: number;
}

export interface ImageStore {
  /** `name` is the file's name without an extension, e.g. a story or account id. */
  save(name: string, image: UploadedImage): Promise<StoredImage>;
}

const CONTENT_TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" };

/** No place to keep uploaded images in this environment (e.g. no Vercel Blob store connected). */
export class ImagesUnavailableError extends Error {
  constructor() {
    super("Images can't be saved here yet: connect a Vercel Blob store to the project.");
  }
}

/**
 * Vercel Blob (public store). Each upload gets its own URL, so an earlier
 * version of a story keeps the picture it had.
 */
export function createBlobImageStore(token: string, folder: string): ImageStore {
  return {
    async save(name, image) {
      const contentType = CONTENT_TYPES[image.extension];
      if (!contentType) throw new Error("Unsupported image type.");
      const { url } = await put(`${folder}/${name}.${image.extension}`, Buffer.from(image.bytes), {
        access: "public",
        addRandomSuffix: true,
        contentType,
        token,
      });
      return { src: url, width: image.width, height: image.height };
    },
  };
}

/** Files under public/<folder> (local development only; Vercel's filesystem is read-only). */
export function createFsImageStore(folder: string, root = process.cwd()): ImageStore {
  const dir = path.join(root, "public", folder);
  return {
    async save(name, image) {
      if (!CONTENT_TYPES[image.extension]) throw new Error("Unsupported image type.");
      await mkdir(dir, { recursive: true });
      const file = `${name}.${image.extension}`;
      const temp = path.join(/*turbopackIgnore: true*/ dir, `${file}.${randomBytes(6).toString("hex")}.tmp`);
      try {
        await writeFile(temp, image.bytes);
        await rename(temp, path.join(/*turbopackIgnore: true*/ dir, file));
      } catch (error) {
        await rm(temp, { force: true });
        throw error;
      }
      return { src: `/${folder}/${file}`, width: image.width, height: image.height };
    },
  };
}

/** Blob when it's configured, local files in development, and nothing on Vercel without Blob. */
export function getImageStore(folder: string): ImageStore | null {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (token) return createBlobImageStore(token, folder);
  return process.env.VERCEL ? null : createFsImageStore(folder);
}
