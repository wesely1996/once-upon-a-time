import { describe, expect, it } from "vitest";
import { countStoriesByEra, countStoriesByRegion, formatEraSpan, groupStoriesByEra } from "./stats";
import { makeStory, testRegions, testTimeline } from "./test-fixtures";

const stories = [
  makeStory({ title: "Late", regionId: "varrow", timeline: { eraId: "age-of-crowns", year: 1300 } }),
  makeStory({ title: "Old town", regionId: "old-varrow", timeline: { eraId: "age-of-crowns", year: 1200 } }),
  makeStory({ title: "Oath", regionId: "ironmarch", timeline: { eraId: "the-sundering", year: 41 } }),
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
  it("counts per era", () => {
    expect(countStoriesByEra(stories, testTimeline)).toEqual({ "the-sundering": 1, "age-of-crowns": 2 });
  });

  it("groups stories by era in order, chronologically within each", () => {
    const groups = groupStoriesByEra(stories, testTimeline);
    expect(groups.map((g) => [g.era.id, g.stories.map((s) => s.title)])).toEqual([
      ["the-sundering", ["Oath"]],
      ["age-of-crowns", ["Old town", "Late"]],
    ]);
  });

  it("formats era spans, including open-ended and pre-calendar eras", () => {
    const [sundering, crowns] = testTimeline.eras;
    expect(formatEraSpan(sundering, testTimeline)).toBe("0 AS to 112 AS");
    expect(formatEraSpan(crowns, testTimeline)).toBe("113 AS onwards");
    expect(formatEraSpan({ ...sundering, startYear: -4000, endYear: -1 }, testTimeline)).toBe(
      "4000 before AS to 1 before AS",
    );
  });
});
