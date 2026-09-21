import { describe, expect, it } from "vitest";
import { currentEra, finiteEra, makeStory, testId, testRegions, testTimeline, yearIn, yearOutside } from "./test-fixtures";
import { buildStory, checkStory, deriveExcerpt, slugify, type StoryDraft } from "./write";

const draft: StoryDraft = {
  slug: "the-salt-oath",
  title: "  The Salt Oath ",
  subtitle: "",
  excerpt: "",
  timeline: { eraId: currentEra.id, year: yearIn(currentEra), label: " " },
  regionId: "varrow",
  links: [],
  tags: [],
  access: "free",
  teaserParagraphs: 4,
  status: "draft",
};
const body = "First paragraph of the tale, with *emphasis* and a [link](/x).\n\nSecond paragraph.";
const NOW = "2026-09-18T12:00:00.000Z";

describe("slugify", () => {
  it.each([
    ["The Last Lamp of Varrow!", "the-last-lamp-of-varrow"],
    ["Ilse’s  Oath — Part II", "ilses-oath-part-ii"],
    ["Élan & Écume", "elan-ecume"],
    ["---", ""],
  ])("%s → %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe("deriveExcerpt", () => {
  it("uses the first paragraph as plain text", () => {
    expect(deriveExcerpt(body)).toBe("First paragraph of the tale, with emphasis and a link.");
  });

  it("cuts long paragraphs at a word boundary", () => {
    const long = "word ".repeat(100);
    const excerpt = deriveExcerpt(long, 50);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(51);
    expect(excerpt).not.toMatch(/\s…$/);
  });

  it("skips MDX imports and components", () => {
    expect(deriveExcerpt('import X from "y"\n\n<Aside>note</Aside>\n\nReal start.')).toBe("Real start.");
  });
});

describe("buildStory", () => {
  it("fills identity, timestamps and derived fields, and tidies blanks", () => {
    const story = buildStory({ id: testId(1), draft, body, now: NOW });
    expect(story).toMatchObject({
      id: testId(1),
      title: "The Salt Oath",
      excerpt: "First paragraph of the tale, with emphasis and a link.",
      createdAt: NOW,
      updatedAt: NOW,
      wordCount: 12,
      readingMinutes: 1,
    });
    expect(story).not.toHaveProperty("subtitle");
    expect(story).not.toHaveProperty("publishedAt");
    expect(story).not.toHaveProperty("teaserParagraphs");
    expect(story.timeline).toEqual({ eraId: currentEra.id, year: yearIn(currentEra) });
  });

  it("stamps publishedAt the first time a story is published, and keeps it after", () => {
    const published = buildStory({ id: testId(1), draft: { ...draft, status: "published" }, body, now: NOW });
    expect(published.publishedAt).toBe(NOW);
    const later = buildStory({
      id: testId(1),
      draft: { ...draft, status: "published" },
      body,
      now: "2026-10-01T00:00:00.000Z",
      existing: published,
    });
    expect(later.publishedAt).toBe(NOW);
    expect(later.createdAt).toBe(NOW);
    expect(later.updatedAt).toBe("2026-10-01T00:00:00.000Z");
  });

  it("keeps the teaser length only for premium stories", () => {
    expect(buildStory({ id: testId(1), draft: { ...draft, access: "premium" }, body, now: NOW }).teaserParagraphs).toBe(4);
  });
});

describe("checkStory", () => {
  const existing = makeStory({ slug: "taken" });
  const world = { stories: [existing], regions: testRegions, timeline: testTimeline };
  const build = (overrides: Partial<StoryDraft>) => buildStory({ id: testId(500), draft: { ...draft, ...overrides }, body, now: NOW });
  const fields = (overrides: Partial<StoryDraft>) => checkStory(build(overrides), world).map((e) => e.field);

  it("accepts a consistent story", () => {
    expect(checkStory(build({}), world)).toEqual([]);
  });

  it("allows a story to keep its own slug when edited", () => {
    const edited = buildStory({ id: existing.id, draft: { ...draft, slug: "taken" }, body, now: NOW, existing });
    expect(checkStory(edited, world)).toEqual([]);
  });

  it("flags duplicate slugs, unknown regions and eras, and years outside the era", () => {
    expect(fields({ slug: "taken" })).toEqual(["slug"]);
    expect(fields({ regionId: "atlantis" })).toEqual(["regionId"]);
    expect(fields({ timeline: { eraId: "no-era", year: 5 } })).toEqual(["timeline.eraId"]);
    expect(fields({ timeline: { eraId: finiteEra.id, year: yearOutside(finiteEra) } })).toEqual(["timeline.year"]);
  });

  it("flags bad links", () => {
    expect(fields({ links: [{ targetId: testId(999), kind: "related" }] })).toEqual(["links"]);
    expect(fields({ links: [{ targetId: testId(500), kind: "related" }] })).toEqual(["links"]);
    expect(
      fields({
        links: [
          { targetId: existing.id, kind: "related" },
          { targetId: existing.id, kind: "sequel" },
        ],
      }),
    ).toEqual(["links"]);
  });

  it("reports schema problems against their field", () => {
    expect(fields({ slug: "Not A Slug", title: "" })).toEqual(expect.arrayContaining(["slug", "title"]));
  });
});
