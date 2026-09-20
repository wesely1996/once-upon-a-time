import type { z } from "zod";
import type {
  accessLevelSchema,
  coverImageSchema,
  eraSchema,
  regionSchema,
  storyLinkKindSchema,
  storyLinkSchema,
  storySchema,
  storyStatusSchema,
  worldEntryKindSchema,
  worldEntrySchema,
  timelineFileSchema,
  timelinePositionSchema,
  regionMapSchema,
} from "./schema";

export type AccessLevel = z.infer<typeof accessLevelSchema>;
export type StoryStatus = z.infer<typeof storyStatusSchema>;
export type StoryLinkKind = z.infer<typeof storyLinkKindSchema>;
export type CoverImage = z.infer<typeof coverImageSchema>;
export type TimelinePosition = z.infer<typeof timelinePositionSchema>;
export type StoryLink = z.infer<typeof storyLinkSchema>;
export type Story = z.infer<typeof storySchema>;
export type WorldEntryKind = z.infer<typeof worldEntryKindSchema>;
export type WorldEntry = z.infer<typeof worldEntrySchema>;
export type Region = z.infer<typeof regionSchema>;
export type Era = z.infer<typeof eraSchema>;
export type Timeline = z.infer<typeof timelineFileSchema>;
export type RegionMap = z.infer<typeof regionMapSchema>;

export interface StoryWithBody extends Story {
  body: string;
}

export interface StoryQuery {
  regionIds?: string[];
  /** When filtering by region, also match stories in its sub-regions. Default true. */
  includeSubregions?: boolean;
  eraIds?: string[];
  yearFrom?: number;
  yearTo?: number;
  access?: AccessLevel;
  /** Default "published". Readers never see anything else. */
  status?: StoryStatus | "any";
  sort?: "chronological" | "newest" | "title";
}
