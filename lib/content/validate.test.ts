import { describe, expect, it } from "vitest";
import { deriveStoryStats } from "./derive";
import { makeStory, testId, testRegions, testTimeline } from "./test-fixtures";
import type { Story } from "./types";
import { validateContent, type RawContent } from "./validate";

const body = "One two three four.";

function setup(stories: Story[], overrides: Partial<RawContent> = {}): RawContent {
  return {
    stories,
    regions: testRegions,
    timeline: testTimeline,
    map: {
      viewBox: "0 0 100 100",
      regions: testRegions.map((r) => ({ regionId: r.id, path: "M0 0 L1 1 Z", labelAt: [0, 0] })),
    },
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
    expect(messages(setup([valid({ timeline: { eraId: "the-sundering", year: 500 } })]))).toEqual([
      'warning: Year 500 is outside era "the-sundering" (0 to 112)',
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
    expect(messages(setup([story], { assetExists: () => false }))).toEqual([
      "error: Cover image not found: public/covers/missing.webp",
    ]);
  });

  it("detects region parent cycles and unknown map regions", () => {
    const regions = [
      { id: "a", slug: "a", name: "A", parentId: "b" },
      { id: "b", slug: "b", name: "B", parentId: "a" },
    ];
    const map = { viewBox: "0 0 10 10", regions: [{ regionId: "zzz", path: "M0 0", labelAt: [0, 0] }] };
    const result = messages(setup([], { regions, map }));
    expect(result).toContain("error: Region parent chain contains a cycle");
    expect(result).toContain('error: Shape for unknown region "zzz"');
  });
});
