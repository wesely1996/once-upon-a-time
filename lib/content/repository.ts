import type { CoverImage, Region, RegionMap, Story, StoryQuery, StoryStatus, Timeline, WorldEntry, WorldEntryKind } from "./types";
import type { WorldEntryDraft } from "./world";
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

export interface WorldEntryQuery {
  kind?: WorldEntryKind;
  /** Default "published". Readers never see anything else. */
  status?: StoryStatus | "any";
  regionId?: string;
}

/** Characters, locations and whatever the World holds next. */
export interface WorldEntryRepository {
  list(query?: WorldEntryQuery): Promise<WorldEntry[]>;
  getById(id: string): Promise<WorldEntry | null>;
  getBySlug(slug: string): Promise<WorldEntry | null>;
  getBody(id: string): Promise<string | null>;
}

export interface WorldEntryWriter {
  create(id: string, draft: WorldEntryDraft, body: string): Promise<WorldEntry>;
  /** Fails with StoryConflictError if the entry changed since `expectedUpdatedAt`. */
  update(id: string, draft: WorldEntryDraft, body: string, expectedUpdatedAt: string): Promise<WorldEntry>;
  saveImage(entryId: string, image: CoverUpload): Promise<Omit<CoverImage, "alt">>;
}

/** Nations, eras and maps: the fixed world the stories and entries sit in. */
export interface WorldRepository {
  getRegions(): Promise<Region[]>;
  getTimeline(): Promise<Timeline>;
  getMaps(): Promise<RegionMap[]>;
}

export type CoverUpload = { bytes: Uint8Array; extension: string; width: number; height: number };

/**
 * Writes. Implementations must validate with checkStory() and be all-or-nothing:
 * the fs writer writes the body before the index; the database writer stores a
 * save in one transaction. Archiving is a status change, never a delete.
 */
export interface StoryWriter {
  create(id: string, draft: StoryDraft, body: string): Promise<Story>;
  /** Fails with StoryConflictError if the story changed since `expectedUpdatedAt`. */
  update(id: string, draft: StoryDraft, body: string, expectedUpdatedAt: string): Promise<Story>;
  /** Stores a cover image and returns its public reference (alt text is added by the caller). */
  saveCover(storyId: string, image: CoverUpload): Promise<Omit<CoverImage, "alt">>;
}

/** Where cover images are kept (public files locally, Vercel Blob in production). */
export interface CoverStore {
  save(storyId: string, image: CoverUpload): Promise<Omit<CoverImage, "alt">>;
}

/** A story as it was before a later save replaced it. */
export interface StoryRevision {
  /** When this version was saved (its updatedAt). */
  savedAt: string;
  story: Story;
  body: string;
}

/** Earlier versions of each story (database backend only), newest first. */
export interface StoryHistory {
  list(id: string): Promise<StoryRevision[]>;
  /**
   * Saves an earlier version's text and details as the current version. The
   * story keeps its current status: restoring never publishes or unpublishes.
   */
  restore(id: string, savedAt: string, expectedUpdatedAt: string): Promise<Story>;
}

export interface Repositories {
  stories: StoryRepository;
  entries: WorldEntryRepository;
  world: WorldRepository;
}
