import "server-only";
import { createFsStoryWriter } from "./adapters/fs/writer";
import type { StoryWriter } from "./repository";

export class WriterUnavailableError extends Error {}

/**
 * The story writer for this environment. Local files for now; the deployed
 * site can't write to disk (Vercel's filesystem is read-only), so it refuses
 * until the GitHub-commit writer arrives in Phase 4.
 */
export function getStoryWriter(): StoryWriter {
  if (process.env.VERCEL) {
    throw new WriterUnavailableError(
      "Saving from the deployed site isn't switched on yet. Write stories in a local copy for now; publishing from here arrives with the GitHub writer.",
    );
  }
  return createFsStoryWriter();
}
