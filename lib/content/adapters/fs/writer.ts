import { randomBytes } from "node:crypto";
import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { createFsImageStore } from "@/lib/images/store";
import type { CoverStore, StoryWriter, WorldEntryWriter } from "../../repository";
import { storyIdSchema } from "../../schema";
import type { Story, WorldEntry } from "../../types";
import { buildWorldEntry, checkWorldEntry, type WorldEntryDraft } from "../../world";
import {
  buildStory,
  checkStory,
  StoryConflictError,
  StoryNotFoundError,
  StoryValidationError,
  type StoryDraft,
} from "../../write";
import { createFsWorld, readStoriesFile, readWorldFile } from "./index";
import { contentPaths, type ContentPaths } from "./paths";

/**
 * Writes stories to local files (development / self-hosted). Writes are
 * serialised by an in-process lock and each file is replaced atomically
 * (temp file + rename). The body is written before the index, so
 * data/stories.json never points at a body that doesn't exist.
 */
export function createFsStoryWriter(paths: ContentPaths = contentPaths, clock: () => Date = () => new Date()): StoryWriter {
  const world = createFsWorld(paths);
  const locked = createLock();
  const covers = createFsCoverStore(paths);

  async function save(id: string, draft: StoryDraft, body: string, expectedUpdatedAt?: string): Promise<Story> {
    if (!storyIdSchema.safeParse(id).success) throw new StoryNotFoundError(id);

    return locked(async () => {
      const [stories, regions, timeline] = await Promise.all([readStoriesFile(paths), world.getRegions(), world.getTimeline()]);
      const index = stories.findIndex((s) => s.id === id);
      const existing = index >= 0 ? stories[index] : undefined;

      if (expectedUpdatedAt === undefined && existing) throw new StoryValidationError([{ field: "form", message: "This story already exists." }]);
      if (expectedUpdatedAt !== undefined && !existing) throw new StoryNotFoundError(id);
      if (existing && existing.updatedAt !== expectedUpdatedAt) throw new StoryConflictError();

      const story = buildStory({ id, draft, body, now: clock().toISOString(), existing });
      const errors = checkStory(story, { stories, regions, timeline });
      if (errors.length) throw new StoryValidationError(errors);

      const next = existing ? stories.map((s) => (s.id === id ? story : s)) : [...stories, story];
      await writeAtomic(paths.storyBody(id), body.endsWith("\n") ? body : `${body}\n`);
      await writeAtomic(paths.stories, `${JSON.stringify(next, null, 2)}\n`);
      return story;
    });
  }

  return {
    create: (id, draft, body) => save(id, draft, body),
    update: (id, draft, body, expectedUpdatedAt) => save(id, draft, body, expectedUpdatedAt),

    async saveCover(storyId, image) {
      if (!storyIdSchema.safeParse(storyId).success) throw new StoryNotFoundError(storyId);
      return covers.save(storyId, image);
    },
  };
}

/** Cover images as files in public/covers (local development only). */
export function createFsCoverStore(paths: ContentPaths = contentPaths): CoverStore {
  return {
    async save(storyId, image) {
      if (!storyIdSchema.safeParse(storyId).success) throw new StoryNotFoundError(storyId);
      if (!/^(jpg|png|webp|avif)$/.test(image.extension)) throw new Error("Unsupported image type.");
      await mkdir(paths.coversDir, { recursive: true });
      // One cover per story: clear older versions (possibly another format).
      const old = (await readdir(paths.coversDir)).filter((f) => f.startsWith(`${storyId}.`));
      // Writer paths are only used locally (production refuses to write), so keep
      // them out of the serverless trace.
      await Promise.all(old.map((f) => rm(path.join(/*turbopackIgnore: true*/ paths.coversDir, f), { force: true })));
      const file = `${storyId}.${image.extension}`;
      await writeAtomic(path.join(/*turbopackIgnore: true*/ paths.coversDir, file), image.bytes);
      return { src: `/covers/${file}`, width: image.width, height: image.height };
    },
  };
}

async function writeAtomic(file: string, data: string | Uint8Array) {
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    await writeFile(temp, data);
    await rename(temp, file);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

/** Runs tasks one at a time, in order. */
function createLock() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = tail.then(task, task);
    tail = run.catch(() => {});
    return run;
  };
}

/** Writes world entries to local files, the same way as stories. */
export function createFsWorldEntryWriter(paths: ContentPaths = contentPaths, clock: () => Date = () => new Date()): WorldEntryWriter {
  const world = createFsWorld(paths);
  const images = createFsImageStore("world");
  const locked = createLock();

  async function save(id: string, draft: WorldEntryDraft, body: string, expectedUpdatedAt?: string): Promise<WorldEntry> {
    if (!storyIdSchema.safeParse(id).success) throw new StoryNotFoundError(id);

    return locked(async () => {
      const [entries, regions] = await Promise.all([readWorldFile(paths), world.getRegions()]);
      const index = entries.findIndex((e) => e.id === id);
      const existing = index >= 0 ? entries[index] : undefined;

      if (expectedUpdatedAt === undefined && existing) throw new StoryValidationError([{ field: "form", message: "This entry already exists." }]);
      if (expectedUpdatedAt !== undefined && !existing) throw new StoryNotFoundError(id);
      if (existing && existing.updatedAt !== expectedUpdatedAt) throw new StoryConflictError();

      const entry = buildWorldEntry({ id, draft, now: clock().toISOString(), existing });
      const errors = checkWorldEntry(entry, { entries, regions });
      if (errors.length) throw new StoryValidationError(errors);

      const next = existing ? entries.map((e) => (e.id === id ? entry : e)) : [...entries, entry];
      await writeAtomic(paths.worldBody(id), body.endsWith("\n") ? body : `${body}\n`);
      await writeAtomic(paths.world, `${JSON.stringify(next, null, 2)}\n`);
      return entry;
    });
  }

  return {
    create: (id, draft, body) => save(id, draft, body),
    update: (id, draft, body, expectedUpdatedAt) => save(id, draft, body, expectedUpdatedAt),
    async saveImage(entryId, image) {
      if (!storyIdSchema.safeParse(entryId).success) throw new StoryNotFoundError(entryId);
      return images.save(entryId, image);
    },
  };
}
