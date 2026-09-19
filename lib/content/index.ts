import { cacheLife, cacheTag } from "next/cache";
import { createFsRepositories } from "./adapters/fs";
import type { Repositories } from "./repository";
import type { StoryQuery } from "./types";

export type * from "./types";

/**
 * The only entry point the app uses for content. Each read is cached with a
 * tag; admin writes call updateTag(contentTags.*) to refresh.
 *
 * The public site always reads the content files deployed with it, whatever
 * CONTENT_BACKEND says: that setting only chooses where the writer's desk reads
 * and saves (./backend.ts). With the GitHub backend, saves reach readers by
 * being merged and redeployed, which brings the new files along.
 */
const repos: Repositories = createFsRepositories();

export const contentTags = {
  stories: "stories",
  story: (id: string) => `story:${id}`,
  world: "world",
} as const;

export async function listStories(query?: StoryQuery) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.stories);
  return repos.stories.list(query);
}

export async function getStoryBySlug(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.stories);
  return repos.stories.getBySlug(slug);
}

export async function getStoryById(id: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.stories);
  return repos.stories.getById(id);
}

export async function getStoryBody(id: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.story(id));
  return repos.stories.getBody(id);
}

export async function getRegions() {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.world);
  return repos.world.getRegions();
}

export async function getTimeline() {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.world);
  return repos.world.getTimeline();
}

export async function getMaps() {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.world);
  return repos.world.getMaps();
}
