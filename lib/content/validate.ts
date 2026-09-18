import type { z } from "zod";
import { deriveStoryStats } from "./derive";
import { expandRegions } from "./query";
import { mapsFileSchema, regionsFileSchema, storiesFileSchema, timelineFileSchema } from "./schema";

export interface ContentIssue {
  level: "error" | "warning";
  where: string;
  message: string;
}

export interface RawContent {
  stories: unknown;
  regions: unknown;
  timeline: unknown;
  maps: unknown;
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
  const maps = parse(mapsFileSchema, raw.maps, "data/maps.json");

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

  if (maps && regions) {
    findDuplicates(maps.map((m) => m.id)).forEach((id) => error("data/maps.json", `Duplicate map id "${id}"`));
    const worldMaps = maps.filter((m) => !m.regionId);
    if (worldMaps.length !== 1) error("data/maps.json", `Expected one world map (without a regionId), found ${worldMaps.length}`);

    for (const map of maps) {
      const where = `map "${map.id}"`;
      if (map.image.src.startsWith("/") && !raw.assetExists(map.image.src)) error(where, `Image not found: public${map.image.src}`);
      if (map.regionId && !regionIds.has(map.regionId)) error(where, `Detail map for unknown region "${map.regionId}"`);

      // A world map shows top-level regions; a detail map shows the sub-regions of its region.
      const allowed = map.regionId
        ? new Set([...expandRegions([map.regionId], regions, true)].filter((id) => id !== map.regionId))
        : new Set(regions.filter((r) => !r.parentId).map((r) => r.id));
      for (const shape of map.regions) {
        if (!regionIds.has(shape.regionId)) error(where, `Shape for unknown region "${shape.regionId}"`);
        else if (!allowed.has(shape.regionId)) {
          error(where, map.regionId ? `"${shape.regionId}" isn't part of "${map.regionId}"` : `"${shape.regionId}" is a sub-region; put it on its region's detail map`);
        }
        const [x, y] = shape.labelAt;
        if (x < 0 || y < 0 || x > map.image.width || y > map.image.height) error(where, `Label for "${shape.regionId}" is outside the image`);
      }
      findDuplicates(map.regions.map((r) => r.regionId)).forEach((id) => error(where, `"${id}" has two shapes`));
    }

    const world = worldMaps[0];
    const onWorld = new Set(world?.regions.map((r) => r.regionId));
    for (const region of regions) {
      if (!region.parentId) {
        if (world && !onWorld.has(region.id)) warn(`region "${region.id}"`, "Region has no shape on the world map");
        continue;
      }
      const detail = maps.find((m) => m.regionId === region.parentId);
      if (detail && !detail.regions.some((r) => r.regionId === region.id)) {
        warn(`region "${region.id}"`, `Region has no shape on the "${detail.id}" map`);
      }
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
