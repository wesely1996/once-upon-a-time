import { readFile } from "node:fs/promises";
import type { z } from "zod";
import type { Repositories, StoryRepository, WorldEntryRepository, WorldRepository } from "../../repository";
import { applyStoryQuery } from "../../query";
import type { WorldEntry } from "../../types";
import {
  mapsFileSchema,
  regionsFileSchema,
  storiesFileSchema,
  storyIdSchema,
  timelineFileSchema,
  worldFileSchema,
} from "../../schema";
import { contentPaths, type ContentPaths } from "./paths";

async function readJson<T extends z.ZodType>(file: string, schema: T): Promise<z.infer<T>> {
  const raw = await readFile(file, "utf8");
  const parsed = schema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    throw new Error(`Invalid content in ${file}:\n${parsed.error.message}`);
  }
  return parsed.data;
}

export function readStoriesFile(paths: ContentPaths) {
  return readJson(paths.stories, storiesFileSchema);
}

export function createFsWorld(paths: ContentPaths): WorldRepository {
  return {
    getRegions: () => readJson(paths.regions, regionsFileSchema),
    getTimeline: () => readJson(paths.timeline, timelineFileSchema),
    getMaps: () => readJson(paths.maps, mapsFileSchema),
  };
}

/** Every story and its body, as stored in the files (the database's starting content). */
export async function readFsContent(paths: ContentPaths = contentPaths) {
  const stories = await readStoriesFile(paths);
  const bodies: Record<string, string> = {};
  for (const story of stories) {
    if (!storyIdSchema.safeParse(story.id).success) throw new Error(`Invalid story id ${story.id}`);
    bodies[story.id] = await readFile(paths.storyBody(story.id), "utf8");
  }
  return { stories, bodies };
}

export function createFsRepositories(paths: ContentPaths = contentPaths): Repositories {
  const world = createFsWorld(paths);
  const stories: StoryRepository = {
    async list(query) {
      const [all, regions] = await Promise.all([readStoriesFile(paths), world.getRegions()]);
      return applyStoryQuery(all, regions, query);
    },
    async getById(id) {
      return (await readStoriesFile(paths)).find((s) => s.id === id) ?? null;
    },
    async getBySlug(slug) {
      return (await readStoriesFile(paths)).find((s) => s.slug === slug) ?? null;
    },
    async getBody(id) {
      // The id becomes part of a file path — only ever accept a well-formed ULID.
      if (!storyIdSchema.safeParse(id).success) return null;
      try {
        return await readFile(paths.storyBody(id), "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
  };
  return { stories, entries: createFsWorldEntries(paths), world };
}

export function readWorldFile(paths: ContentPaths) {
  return readJson(paths.world, worldFileSchema).catch((error: NodeJS.ErrnoException) => {
    // The World may not have been written to yet.
    if (error.code === "ENOENT") return [] as WorldEntry[];
    throw error;
  });
}

/** Every world entry and its body, as stored in the files (the database's starting content). */
export async function readFsWorld(paths: ContentPaths = contentPaths) {
  const entries = await readWorldFile(paths);
  const bodies: Record<string, string> = {};
  for (const entry of entries) {
    if (!storyIdSchema.safeParse(entry.id).success) throw new Error(`Invalid world entry id ${entry.id}`);
    bodies[entry.id] = await readFile(paths.worldBody(entry.id), "utf8");
  }
  return { entries, bodies };
}

export function createFsWorldEntries(paths: ContentPaths = contentPaths): WorldEntryRepository {
  const read = () => readWorldFile(paths);
  return {
    async list(query) {
      const status = query?.status ?? "published";
      return (await read())
        .filter((entry) => (status === "any" ? true : entry.status === status))
        .filter((entry) => (query?.kind ? entry.kind === query.kind : true))
        .filter((entry) => (query?.regionId ? entry.regionId === query.regionId : true))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    getById: async (id) => (await read()).find((e) => e.id === id) ?? null,
    getBySlug: async (slug) => (await read()).find((e) => e.slug === slug) ?? null,
    async getBody(id) {
      if (!storyIdSchema.safeParse(id).success) return null;
      try {
        return await readFile(paths.worldBody(id), "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
  };
}
