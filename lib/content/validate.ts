import type { z } from "zod";
import { deriveStoryStats } from "./derive";
import { regionsFileSchema, storiesFileSchema, timelineFileSchema, worldMapFileSchema } from "./schema";

export interface ContentIssue {
  level: "error" | "warning";
  where: string;
  message: string;
}

export interface RawContent {
  stories: unknown;
  regions: unknown;
  timeline: unknown;
  map: unknown;
  /** Story bodies keyed by filename stem (the story id). */
  bodies: Map<string, string>;
  /** Checks whether a /public-relative asset (e.g. "/covers/x.webp") exists. */
  assetExists: (publicPath: string) => boolean;
}

/**
 * Cross-file integrity checks the schemas alone can't express: references
 * between stories/regions/eras, missing or orphaned bodies, stale derived
 * fields. Used by `npm run validate:content`, CI, and (Phase 3) the admin
 * writer before it saves.
 */
export function validateContent(raw: RawContent): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const error = (where: string, message: string) => issues.push({ level: "error", where, message });
  const warn = (where: string, message: string) => issues.push({ level: "warning", where, message });

  const parse = <T extends z.ZodType>(schema: T, value: unknown, file: string): z.infer<T> | null => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      error(`${file}${issue.path.length ? ` → ${issue.path.join(".")}` : ""}`, issue.message);
    }
    return null;
  };

  const stories = parse(storiesFileSchema, raw.stories, "data/stories.json");
  const regions = parse(regionsFileSchema, raw.regions, "data/regions.json");
  const timeline = parse(timelineFileSchema, raw.timeline, "data/timeline.json");
  const map = parse(worldMapFileSchema, raw.map, "data/map.json");

  const regionIds = new Set(regions?.map((r) => r.id));
  const eras = new Map(timeline?.eras.map((e) => [e.id, e]));

  if (regions) {
    findDuplicates(regions.map((r) => r.id)).forEach((id) => error("data/regions.json", `Duplicate region id "${id}"`));
    findDuplicates(regions.map((r) => r.slug)).forEach((s) => error("data/regions.json", `Duplicate region slug "${s}"`));
    const parents = new Map(regions.map((r) => [r.id, r.parentId ?? null]));
    for (const region of regions) {
      if (region.parentId && !regionIds.has(region.parentId)) {
        error(`region "${region.id}"`, `Unknown parent region "${region.parentId}"`);
      }
      // Walk up the parent chain; revisiting a region means a cycle.
      const seen = new Set<string>();
      let current: string | null = region.id;
      while (current && !seen.has(current)) {
        seen.add(current);
        current = parents.get(current) ?? null;
      }
      if (current) error(`region "${region.id}"`, "Region parent chain contains a cycle");
    }
  }

  if (timeline) {
    findDuplicates(timeline.eras.map((e) => e.id)).forEach((id) => error("data/timeline.json", `Duplicate era id "${id}"`));
    for (const era of timeline.eras) {
      if (era.endYear !== null && era.endYear < era.startYear) {
        error(`era "${era.id}"`, "endYear is before startYear");
      }
    }
  }

  if (map && regions) {
    for (const shape of map.regions) {
      if (!regionIds.has(shape.regionId)) error("data/map.json", `Shape for unknown region "${shape.regionId}"`);
    }
    const mapped = new Set(map.regions.map((r) => r.regionId));
    for (const region of regions) {
      if (!mapped.has(region.id)) warn(`region "${region.id}"`, "Region has no shape on the map");
    }
  }

  if (stories) {
    findDuplicates(stories.map((s) => s.id)).forEach((id) => error("data/stories.json", `Duplicate story id "${id}"`));
    findDuplicates(stories.map((s) => s.slug)).forEach((s) => error("data/stories.json", `Duplicate story slug "${s}"`));
    const storyIds = new Set(stories.map((s) => s.id));

    for (const story of stories) {
      const where = `story "${story.slug}"`;

      if (regions && !regionIds.has(story.regionId)) error(where, `Unknown region "${story.regionId}"`);

      const era = eras.get(story.timeline.eraId);
      if (timeline && !era) error(where, `Unknown era "${story.timeline.eraId}"`);
      if (era && (story.timeline.year < era.startYear || (era.endYear !== null && story.timeline.year > era.endYear))) {
        warn(where, `Year ${story.timeline.year} is outside era "${era.id}" (${era.startYear} to ${era.endYear ?? "now"})`);
      }

      const targets = new Set<string>();
      for (const link of story.links) {
        if (link.targetId === story.id) error(where, "Story links to itself");
        else if (!storyIds.has(link.targetId)) error(where, `Link to unknown story "${link.targetId}"`);
        if (targets.has(link.targetId)) warn(where, `Duplicate link to "${link.targetId}"`);
        targets.add(link.targetId);
      }

      if (story.cover && story.cover.src.startsWith("/") && !raw.assetExists(story.cover.src)) {
        error(where, `Cover image not found: public${story.cover.src}`);
      }

      if (story.status === "published" && !story.publishedAt) {
        error(where, "Published stories need publishedAt");
      }

      const body = raw.bodies.get(story.id);
      if (body === undefined) {
        error(where, `Missing body file content/stories/${story.id}.mdx`);
      } else {
        const stats = deriveStoryStats(body);
        if (stats.wordCount !== story.wordCount || stats.readingMinutes !== story.readingMinutes) {
          warn(
            where,
            `Derived stats are stale (stored ${story.wordCount}w/${story.readingMinutes}min, body has ${stats.wordCount}w/${stats.readingMinutes}min)`,
          );
        }
      }
    }

    for (const id of raw.bodies.keys()) {
      if (!storyIds.has(id)) warn(`content/stories/${id}.mdx`, "Body file has no matching story in data/stories.json");
    }
  }

  return issues;
}

function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const value of values) (seen.has(value) ? dupes : seen).add(value);
  return [...dupes];
}
