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
import { contentPaths } from "./paths";

async function readJson<T extends z.ZodType>(file: string, schema: T): Promise<z.infer<T>> {
  const raw = await readFile(file, "utf8");
  const parsed = schema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    throw new Error(`Invalid content in ${file}:\n${parsed.error.message}`);
  }
  return parsed.data;
}

const world: WorldRepository = {
  getRegions: () => readJson(contentPaths.regions, regionsFileSchema),
  getTimeline: () => readJson(contentPaths.timeline, timelineFileSchema),
  getMap: () => readJson(contentPaths.map, worldMapFileSchema),
};

const readStories = () => readJson(contentPaths.stories, storiesFileSchema);

const stories: StoryRepository = {
  async list(query) {
    const [all, regions] = await Promise.all([readStories(), world.getRegions()]);
    return applyStoryQuery(all, regions, query);
  },
  async getById(id) {
    return (await readStories()).find((s) => s.id === id) ?? null;
  },
  async getBySlug(slug) {
    return (await readStories()).find((s) => s.slug === slug) ?? null;
  },
  async getBody(id) {
    // The id becomes part of a file path — only ever accept a well-formed ULID.
    if (!storyIdSchema.safeParse(id).success) return null;
    try {
      return await readFile(contentPaths.storyBody(id), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },
};

export function createFsRepositories(): Repositories {
  return { stories, world };
}
