import { describe, expect, it } from "vitest";
import { deriveStoryStats } from "./derive";
import { finiteEra, makeStory, testId, testRegions, testTimeline, yearOutside } from "./test-fixtures";
import type { Story } from "./types";
import { validateContent, type RawContent } from "./validate";

const body = "One two three four.";

function setup(stories: Story[], overrides: Partial<RawContent> = {}): RawContent {
  return {
    stories,
    regions: testRegions,
    timeline: testTimeline,
    maps: [
      {
        id: "world",
        title: "World",
        image: { src: "/maps/world.webp", width: 100, height: 100 },
        regions: testRegions.filter((r) => !r.parentId).map((r) => ({ regionId: r.id, path: "M0 0 L1 1 Z", labelAt: [1, 1] })),
      },
      {
        id: "coast",
        title: "Coast",
        regionId: "saltcrown-coast",
        image: { src: "/maps/coast.webp", width: 100, height: 100 },
        regions: ["varrow", "old-varrow"].map((regionId) => ({ regionId, path: "M0 0 L1 1 Z", labelAt: [1, 1] })),
      },
    ],
    bodies: new Map(stories.map((s) => [s.id, body])),
    assetExists: () => true,
    ...overrides,
  };
}

const valid = (overrides: Partial<Story> = {}) => makeStory({ ...deriveStoryStats(body), ...overrides });
const messages = (raw: RawContent) => validateContent(raw).map((i) => `${i.level}: ${i.message}`);

describe("validateContent", () => {
  it("accepts consistent content", () => {
    expect(validateContent(setup([valid(), valid()]))).toEqual([]);
  });

  it("reports schema errors with a path", () => {
    const issues = validateContent(setup([{ ...valid(), slug: "Not A Slug" }]));
    expect(issues[0]).toMatchObject({ level: "error", where: "data/stories.json → 0.slug" });
  });

  it("catches broken references", () => {
    const story = valid({
      regionId: "atlantis",
      timeline: { eraId: "no-such-era", year: 5 },
      links: [{ targetId: testId(999), kind: "related" }],
    });
    expect(messages(setup([story]))).toEqual([
      'error: Unknown region "atlantis"',
      'error: Unknown era "no-such-era"',
      `error: Link to unknown story "${testId(999)}"`,
    ]);
  });

  it("rejects self links and duplicate slugs", () => {
    const a = valid({ slug: "same" });
    const b = valid({ slug: "same" });
    a.links = [{ targetId: a.id, kind: "related" }];
    expect(messages(setup([a, b]))).toEqual(['error: Duplicate story slug "same"', "error: Story links to itself"]);
  });

  it("warns about years outside the era", () => {
    const year = yearOutside(finiteEra);
    expect(messages(setup([valid({ timeline: { eraId: finiteEra.id, year } })]))).toEqual([
      `warning: Year ${year} is outside era "${finiteEra.id}" (${finiteEra.startYear} to ${finiteEra.endYear})`,
    ]);
  });

  it("flags missing and orphaned bodies", () => {
    const story = valid();
    expect(messages(setup([story], { bodies: new Map([[testId(777), body]]) }))).toEqual([
      `error: Missing body file content/stories/${story.id}.mdx`,
      "warning: Body file has no matching story in data/stories.json",
    ]);
  });

  it("warns when derived stats are stale", () => {
    expect(messages(setup([valid({ wordCount: 1000 })]))[0]).toMatch(/^warning: Derived stats are stale/);
  });

  it("checks cover files exist", () => {
    const story = valid({ cover: { src: "/covers/missing.webp", alt: "A cover", width: 800, height: 1200 } });
    expect(messages(setup([story], { assetExists: (p) => !p.startsWith("/covers/") }))).toEqual([
      "error: Cover image not found: public/covers/missing.webp",
    ]);
  });

  it("detects region parent cycles", () => {
    const regions = [
      { id: "a", slug: "a", name: "A", parentId: "b" },
      { id: "b", slug: "b", name: "B", parentId: "a" },
    ];
    expect(messages(setup([], { regions }))).toContain("error: Region parent chain contains a cycle");
  });

  describe("maps", () => {
    const base = setup([]);
    const maps = () => structuredClone(base.maps) as { id: string; regionId?: string; image: { src: string }; regions: { regionId: string; labelAt: number[] }[] }[];

    it("accepts a world map plus a detail map of sub-regions", () => {
      expect(messages(base)).toEqual([]);
    });

    it("rejects unknown regions, misplaced sub-regions and labels off the image", () => {
      const m = maps();
      m[0].regions.push({ regionId: "zzz", path: "M0 0", labelAt: [1, 1] } as never);
      m[0].regions.push({ regionId: "varrow", path: "M0 0", labelAt: [1, 1] } as never);
      m[1].regions.push({ regionId: "ironmarch", path: "M0 0", labelAt: [1, 1] } as never);
      m[1].regions[0].labelAt = [500, 1];
      const result = messages(setup([], { maps: m }));
      expect(result).toContain('error: Shape for unknown region "zzz"');
      expect(result).toContain(`error: "varrow" is a sub-region; put it on its region's detail map`);
      expect(result).toContain(`error: "ironmarch" isn't part of "saltcrown-coast"`);
      expect(result).toContain('error: Label for "varrow" is outside the image');
    });

    it("needs exactly one world map and existing images", () => {
      const m = maps();
      delete m[1].regionId;
      expect(messages(setup([], { maps: m }))).toContain("error: Expected one world map (without a regionId), found 2");
      expect(messages(setup([], { assetExists: () => false }))).toContain("error: Image not found: public/maps/world.webp");
    });

    it("warns about regions missing from their map", () => {
      const m = maps();
      m[0].regions.pop();
      m[1].regions.shift(); // varrow, a direct sub-region of the mapped region
      const result = messages(setup([], { maps: m }));
      expect(result).toContain("warning: Region has no shape on the world map");
      expect(result).toContain('warning: Region has no shape on the "coast" map');
    });
  });
});
