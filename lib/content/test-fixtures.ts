import { readFileSync } from "node:fs";
import { cp, mkdir } from "node:fs/promises";
import path from "node:path";
import { createContentPaths, type ContentPaths } from "./adapters/fs/paths";
import { timelineFileSchema } from "./schema";
import type { Region, Story, Timeline } from "./types";

/**
 * The one source of truth for the world's eras: the real data/timeline.json.
 * Tests derive era ids and years from it (currentEra / finiteEra / yearIn) so a
 * timeline edit never needs a test edit.
 */
export const testTimeline: Timeline = timelineFileSchema.parse(
  JSON.parse(readFileSync(path.join(process.cwd(), "data", "timeline.json"), "utf8")),
);

const orderedEras = [...testTimeline.eras].sort((a, b) => a.order - b.order);

/** The current era (open-ended if there is one, else the last). New stories go here. */
export const currentEra = orderedEras.find((e) => e.endYear === null) ?? orderedEras[orderedEras.length - 1];
/** An era with a closed range, earlier than currentEra: for "year outside its era" cases. */
export const finiteEra = orderedEras.find((e) => e.endYear !== null) ?? orderedEras[0];

/** A year comfortably inside an era. */
export function yearIn(era: { startYear: number; endYear: number | null }): number {
  return era.endYear === null ? era.startYear + 5 : Math.floor((era.startYear + era.endYear) / 2);
}
/** A year just past a closed era's end — outside it, whatever the boundaries are. */
export function yearOutside(era: { endYear: number | null; startYear: number }): number {
  return (era.endYear ?? era.startYear) + 1;
}

let counter = 0;

/** Deterministic ULID-shaped ids for tests: 00…01, 00…02, … */
export function testId(n: number): string {
  return String(n).padStart(26, "0");
}

export function makeStory(overrides: Partial<Story> = {}): Story {
  counter += 1;
  return {
    id: testId(counter),
    slug: `story-${counter}`,
    title: `Story ${counter}`,
    excerpt: "An excerpt.",
    timeline: { eraId: currentEra.id, year: yearIn(currentEra) },
    regionId: "varrow",
    links: [],
    access: "free",
    status: "published",
    publishedAt: "2026-01-01T00:00:00.000Z",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    wordCount: 2,
    readingMinutes: 1,
    ...overrides,
  };
}

export const testRegions: Region[] = [
  { id: "saltcrown-coast", slug: "saltcrown-coast", name: "The Saltcrown Coast", parentId: null },
  { id: "varrow", slug: "varrow", name: "Varrow", parentId: "saltcrown-coast" },
  { id: "old-varrow", slug: "old-varrow", name: "Old Varrow", parentId: "varrow" },
  { id: "ironmarch", slug: "ironmarch", name: "The Ironmarch", parentId: null },
];

/**
 * A content root for tests: the real world data (regions, eras, maps) with the
 * fixture stories from e2e/fixtures, since the library itself starts empty.
 */
export function fixtureContentPaths(): ContentPaths {
  const world = createContentPaths(process.cwd());
  const fixtures = createContentPaths(path.join(process.cwd(), "e2e", "fixtures"));
  return { ...world, stories: fixtures.stories, storiesDir: fixtures.storiesDir, storyBody: fixtures.storyBody };
}

/** Copies that same content into `root`, for tests that write to a throwaway folder. */
export async function copyFixtureContent(root: string) {
  await mkdir(path.join(root, "data"), { recursive: true });
  for (const file of ["regions.json", "timeline.json", "maps.json"]) {
    await cp(path.join(process.cwd(), "data", file), path.join(root, "data", file));
  }
  await cp(path.join(process.cwd(), "e2e", "fixtures", "data", "stories.json"), path.join(root, "data", "stories.json"));
  await cp(path.join(process.cwd(), "e2e", "fixtures", "content"), path.join(root, "content"), { recursive: true });
}
