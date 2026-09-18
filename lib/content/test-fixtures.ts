import type { Region, Story, Timeline } from "./types";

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
    timeline: { eraId: "age-of-crowns", year: 1200 },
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

export const testTimeline: Timeline = {
  calendarName: "Reckoning of the Sundering",
  yearSuffix: "AS",
  eras: [
    { id: "the-sundering", name: "The Sundering", startYear: 0, endYear: 112, order: 2 },
    { id: "age-of-crowns", name: "The Age of Crowns", startYear: 113, endYear: null, order: 3 },
  ],
};
