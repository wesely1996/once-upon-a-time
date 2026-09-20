import "server-only";
import { readImageUpload, type ImageCheck } from "@/lib/images/upload";

export type CoverCheck = ImageCheck;

/** Checks an uploaded cover by its actual bytes, not the name or the browser's claimed type. */
export function readCoverImage(file: File): Promise<CoverCheck> {
  return readImageUpload(file, { what: "cover" });
}
