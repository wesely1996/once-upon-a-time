import { readFile } from "node:fs/promises";
import type { z } from "zod";
import type { Repositories, StoryRepository, WorldRepository } from "../../repository";
import { applyStoryQuery } from "../../query";
import {
  regionsFileSchema,
  storiesFileSchema,
  storyIdSchema,
  timelineFileSchema,
  worldMapFileSchema,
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
    getMap: () => readJson(paths.map, worldMapFileSchema),
  };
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
  return { stories, world };
}
