import type { Region, Story, StoryQuery, Timeline, WorldMap } from "./types";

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
  // Write methods (create/update/archive) arrive in Phase 3.
}

export interface WorldRepository {
  getRegions(): Promise<Region[]>;
  getTimeline(): Promise<Timeline>;
  getMap(): Promise<WorldMap>;
}

export interface Repositories {
  stories: StoryRepository;
  world: WorldRepository;
}
