import type { CoverImage, Region, RegionMap, Story, StoryQuery, Timeline } from "./types";
import type { StoryDraft } from "./write";

/**
 * Backend contracts. The app talks only to these interfaces (via ./index.ts);
 * adapters under ./adapters/* implement them. Swapping files for Google Sheets
 * or a database means adding an adapter, not touching pages or components.
 */

export interface StoryRepository {
  list(query?: StoryQuery): Promise<Story[]>;
  getById(id: string): Promise<Story | null>;
  getBySlug(slug: string): Promise<Story | null>;
  /** Body is fetched separately so premium gating can withhold it. */
  getBody(id: string): Promise<string | null>;
}

export interface WorldRepository {
  getRegions(): Promise<Region[]>;
  getTimeline(): Promise<Timeline>;
  getMaps(): Promise<RegionMap[]>;
}

/**
 * Writes. Implementations must validate with checkStory() and be all-or-nothing:
 * the fs writer writes the body before the index; the GitHub writer (Phase 4)
 * makes one commit. Archiving is a status change, never a delete.
 */
export interface StoryWriter {
  create(id: string, draft: StoryDraft, body: string): Promise<Story>;
  /** Fails with StoryConflictError if the story changed since `expectedUpdatedAt`. */
  update(id: string, draft: StoryDraft, body: string, expectedUpdatedAt: string): Promise<Story>;
  /** Stores a cover image and returns its public reference (alt text is added by the caller). */
  saveCover(storyId: string, image: { bytes: Uint8Array; extension: string; width: number; height: number }): Promise<Omit<CoverImage, "alt">>;
}

export interface Repositories {
  stories: StoryRepository;
  world: WorldRepository;
}
