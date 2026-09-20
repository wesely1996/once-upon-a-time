import "server-only";
import { getImageStore } from "@/lib/images/store";
import { getKv } from "@/lib/kv";
import { createFsRepositories, createFsWorld, readFsContent, readFsWorld } from "./adapters/fs";
import { contentPaths } from "./adapters/fs/paths";
import { createFsCoverStore, createFsStoryWriter, createFsWorldEntryWriter } from "./adapters/fs/writer";
import { createKvStories, createKvWorldEntries } from "./adapters/kv";
import { createMemoryDocumentStore, createRedisDocumentStore, type DocumentStore, type MemoryCell } from "./adapters/kv/store";
import type { CoverStore, Repositories, StoryHistory, StoryWriter, WorldEntryWriter } from "./repository";
import { storySchema, worldEntrySchema } from "./schema";
import type { Story, WorldEntry } from "./types";

export class WriterUnavailableError extends Error {}

/**
 * Where stories and world entries live.
 * - "fs" (default): data/*.json and content/**. Development/self-hosting.
 * - "redis": the Upstash database. Saves are live at once and keep earlier versions.
 *   The first read fills an empty database from the files. Without Upstash
 *   (local runs, end-to-end tests) an in-memory store stands in; on Vercel it's required.
 * Nations, eras and maps always come from the files.
 */
export type ContentBackend = "fs" | "redis";

export function contentBackend(): ContentBackend {
  return process.env.CONTENT_BACKEND === "redis" ? "redis" : "fs";
}

/**
 * Where uploads go: Vercel Blob in production, local files in development, and
 * nothing on Vercel without a Blob store. Covers keep their own local store,
 * which also clears a story's older covers.
 */
function uploads(folder: string, local: () => CoverStore): CoverStore | null {
  if (process.env.BLOB_READ_WRITE_TOKEN) return getImageStore(folder);
  return process.env.VERCEL ? null : local();
}

function documentStore<T>(schema: Parameters<typeof createRedisDocumentStore<T>>[1], prefix: string, cellName: string): DocumentStore<T> {
  const kv = getKv();
  if (kv) return createRedisDocumentStore<T>(kv, schema, prefix);
  if (process.env.VERCEL) {
    throw new Error("CONTENT_BACKEND=redis needs the Upstash database (KV_REST_API_URL and KV_REST_API_TOKEN).");
  }
  // Kept on globalThis so every part of the server (and hot reloads) share one store.
  const cells = globalThis as typeof globalThis & Record<string, MemoryCell<T> | undefined>;
  return createMemoryDocumentStore<T>((cells[cellName] ??= { data: null }));
}

let kvContent: { stories: ReturnType<typeof createKvStories>; world: ReturnType<typeof createKvWorldEntries> } | undefined;

function kv() {
  if (kvContent) return kvContent;
  const world = createFsWorld(contentPaths);
  kvContent = {
    stories: createKvStories(documentStore<Story>(storySchema, "content:", "__vermuntStories"), {
      world,
      seed: () => readFsContent(contentPaths),
      covers: uploads("covers", createFsCoverStore),
    }),
    world: createKvWorldEntries(documentStore<WorldEntry>(worldEntrySchema, "world:", "__vermuntWorld"), {
      world,
      seed: () => readFsWorld(contentPaths),
      covers: uploads("world", () => getImageStore("world")!),
    }),
  };
  return kvContent;
}

/** Uncached content reads. Public pages use the cached reads in ./index.ts, which call this. */
export function getContent(): Repositories {
  if (contentBackend() === "redis") {
    return { stories: kv().stories.stories, entries: kv().world.entries, world: createFsWorld(contentPaths) };
  }
  return createFsRepositories();
}

/**
 * What the writer's desk reads: always the latest, including drafts, straight
 * from the store rather than the cached reads.
 */
export const getDeskContent = getContent;

/** The story writer for this environment. */
export function getStoryWriter(): StoryWriter {
  if (contentBackend() === "redis") return kv().stories.writer;
  if (process.env.VERCEL) {
    // Vercel's filesystem is read-only: local-file saves would vanish.
    throw new WriterUnavailableError("Saving isn't available on this deployment. Set CONTENT_BACKEND=redis to save stories in the database.");
  }
  return createFsStoryWriter();
}

/** The writer for characters, locations and the rest of the World. */
export function getWorldEntryWriter(): WorldEntryWriter {
  if (contentBackend() === "redis") return kv().world.writer;
  if (process.env.VERCEL) {
    throw new WriterUnavailableError("Saving isn't available on this deployment. Set CONTENT_BACKEND=redis to save the World in the database.");
  }
  return createFsWorldEntryWriter();
}

/** Earlier versions of stories; null for the file backend (use git history there). */
export function getStoryHistory(): StoryHistory | null {
  return contentBackend() === "redis" ? kv().stories.history : null;
}
