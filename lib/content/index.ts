import { cacheLife, cacheTag } from "next/cache";
import { getContent } from "./backend";
import type { Repositories } from "./repository";
import type { StoryQuery } from "./types";
import type { WorldEntryQuery } from "./repository";

export type * from "./types";

/**
 * The only entry point the app uses for content. Each read is cached with a
 * tag; saves call updateTag(contentTags.*), so a saved story is live at once.
 * CONTENT_BACKEND picks where stories are stored (./backend.ts).
 */
let content: Repositories | undefined;
const repos = () => (content ??= getContent());

export const contentTags = {
  stories: "stories",
  story: (id: string) => `story:${id}`,
  /** Characters, locations and the rest of the World. */
  entries: "entries",
  entry: (id: string) => `entry:${id}`,
  /** Nations, eras and maps. */
  world: "world",
} as const;

export async function listStories(query?: StoryQuery) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.stories);
  return repos().stories.list(query);
}

export async function getStoryBySlug(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.stories);
  return repos().stories.getBySlug(slug);
}

export async function getStoryById(id: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.stories);
  return repos().stories.getById(id);
}

export async function getStoryBody(id: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.story(id));
  return repos().stories.getBody(id);
}

export async function getRegions() {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.world);
  return repos().world.getRegions();
}

export async function getTimeline() {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.world);
  return repos().world.getTimeline();
}

export async function getMaps() {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.world);
  return repos().world.getMaps();
}

export async function listWorldEntries(query?: WorldEntryQuery) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.entries);
  return repos().entries.list(query);
}

export async function getWorldEntryBySlug(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.entries);
  return repos().entries.getBySlug(slug);
}

export async function getWorldEntryById(id: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.entries);
  return repos().entries.getById(id);
}

export async function getWorldEntryBody(id: string) {
  "use cache";
  cacheLife("max");
  cacheTag(contentTags.entry(id));
  return repos().entries.getBody(id);
}
