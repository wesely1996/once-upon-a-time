import "server-only";
import { getKv } from "@/lib/kv";
import { getImageStore } from "@/lib/images/store";
import { createFsRepositories, createFsWorld, readFsContent } from "./adapters/fs";
import { contentPaths } from "./adapters/fs/paths";
import { createFsCoverStore, createFsStoryWriter } from "./adapters/fs/writer";
import { createKvContent } from "./adapters/kv";
import { createMemoryContentStore, createRedisContentStore, type ContentStore } from "./adapters/kv/store";
import type { CoverStore, Repositories, StoryHistory, StoryWriter } from "./repository";

export class WriterUnavailableError extends Error {}

/**
 * Where stories live.
 * - "fs" (default): data/stories.json and content/stories/*.mdx. Development/self-hosting.
 * - "redis": the Upstash database. Saves are live at once and keep earlier versions.
 *   The first read fills an empty database from the files. Without Upstash
 *   (local runs, end-to-end tests) an in-memory store stands in; on Vercel it's required.
 * Nations, eras and maps always come from the files.
 */
export type ContentBackend = "fs" | "redis";

export function contentBackend(): ContentBackend {
  return process.env.CONTENT_BACKEND === "redis" ? "redis" : "fs";
}

function coverStore(): CoverStore | null {
  // Locally the fs store also clears a story's older covers; in production
  // every upload is a new Blob URL, so earlier versions keep their picture.
  if (process.env.BLOB_READ_WRITE_TOKEN) return getImageStore("covers");
  // Vercel's filesystem is read-only: local-file covers would vanish.
  return process.env.VERCEL ? null : createFsCoverStore();
}

function contentStore(): ContentStore {
  const kv = getKv();
  if (kv) return createRedisContentStore(kv);
  if (process.env.VERCEL) {
    throw new Error("CONTENT_BACKEND=redis needs the Upstash database (KV_REST_API_URL and KV_REST_API_TOKEN).");
  }
  // Kept on globalThis so every part of the server (and hot reloads) share one store.
  const g = globalThis as typeof globalThis & { __vermuntContent?: Parameters<typeof createMemoryContentStore>[0] };
  return createMemoryContentStore((g.__vermuntContent ??= { data: null }));
}

let kvContent: ReturnType<typeof createKvContent> | undefined;

function kv() {
  return (kvContent ??= createKvContent(contentStore(), {
    world: createFsWorld(contentPaths),
    seed: () => readFsContent(contentPaths),
    covers: coverStore(),
  }));
}

/** Uncached content reads. Public pages use the cached reads in ./index.ts, which call this. */
export function getContent(): Repositories {
  if (contentBackend() === "redis") return { stories: kv().stories, world: createFsWorld(contentPaths) };
  return createFsRepositories();
}

/**
 * What the writer's desk reads: always the latest, including drafts, straight
 * from the store rather than the cached reads.
 */
export const getDeskContent = getContent;

/** The story writer for this environment. */
export function getStoryWriter(): StoryWriter {
  if (contentBackend() === "redis") return kv().writer;
  if (process.env.VERCEL) {
    // Vercel's filesystem is read-only: local-file saves would vanish.
    throw new WriterUnavailableError("Saving isn't available on this deployment. Set CONTENT_BACKEND=redis to save stories in the database.");
  }
  return createFsStoryWriter();
}

/** Earlier versions of stories; null for the file backend (use git history there). */
export function getStoryHistory(): StoryHistory | null {
  return contentBackend() === "redis" ? kv().history : null;
}
