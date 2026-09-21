import { describe, expect, it } from "vitest";
import { countStoriesByEra, countStoriesByRegion, formatEraSpan, groupStoriesByEra } from "./stats";
import { currentEra, finiteEra, makeStory, testRegions, testTimeline, yearIn } from "./test-fixtures";

const suffix = testTimeline.yearSuffix ?? "";
const currentYear = yearIn(currentEra);
const stories = [
  makeStory({ title: "Late", regionId: "varrow", timeline: { eraId: currentEra.id, year: currentYear + 1 } }),
  makeStory({ title: "Old town", regionId: "old-varrow", timeline: { eraId: currentEra.id, year: currentYear } }),
  makeStory({ title: "Oath", regionId: "ironmarch", timeline: { eraId: finiteEra.id, year: yearIn(finiteEra) } }),
];

describe("countStoriesByRegion", () => {
  it("rolls sub-region stories up into their parents", () => {
    expect(countStoriesByRegion(stories, testRegions)).toEqual({
      "saltcrown-coast": 2,
      varrow: 2,
      "old-varrow": 1,
      ironmarch: 1,
    });
  });
});

describe("era helpers", () => {
  // Expected counts/groups derived from the real eras: the finite era holds Oath, the current era the rest.
  const titlesByEra = (id: string) =>
    id === finiteEra.id ? ["Oath"] : id === currentEra.id ? ["Old town", "Late"] : [];

  it("counts per era (every era, zero included)", () => {
    const expected = Object.fromEntries(testTimeline.eras.map((e) => [e.id, titlesByEra(e.id).length]));
    expect(countStoriesByEra(stories, testTimeline)).toEqual(expected);
  });

  it("groups stories by era in order, chronologically within each", () => {
    const groups = groupStoriesByEra(stories, testTimeline);
    const expected = [...testTimeline.eras].sort((a, b) => a.order - b.order).map((e) => [e.id, titlesByEra(e.id)]);
    expect(groups.map((g) => [g.era.id, g.stories.map((s) => s.title)])).toEqual(expected);
  });

  it("formats era spans, including open-ended and pre-calendar eras", () => {
    // Controlled spans exercise each branch; only the suffix comes from the real timeline.
    const era = (startYear: number, endYear: number | null) => ({ id: "x", name: "X", startYear, endYear, order: 1 });
    expect(formatEraSpan(era(0, 112), testTimeline)).toBe(`0 ${suffix} to 112 ${suffix}`);
    expect(formatEraSpan(era(113, null), testTimeline)).toBe(`113 ${suffix} onwards`);
    expect(formatEraSpan(era(-4000, -1), testTimeline)).toBe(`4000 before ${suffix} to 1 before ${suffix}`);
  });
});
