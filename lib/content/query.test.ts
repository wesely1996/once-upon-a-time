import { describe, expect, it } from "vitest";
import { applyStoryQuery, expandRegions } from "./query";
import { currentEra, finiteEra, makeStory, testRegions, yearIn } from "./test-fixtures";

describe("expandRegions", () => {
  it("includes all descendants when asked", () => {
    expect(expandRegions(["saltcrown-coast"], testRegions, true)).toEqual(
      new Set(["saltcrown-coast", "varrow", "old-varrow"]),
    );
  });

  it("returns only the given ids otherwise", () => {
    expect(expandRegions(["saltcrown-coast"], testRegions, false)).toEqual(new Set(["saltcrown-coast"]));
  });
});

describe("applyStoryQuery", () => {
  // Derived from the real timeline: an early era and the current one, so ordering and
  // era filtering hold whatever the boundaries are (an earlier era always sorts first).
  const middleYear = yearIn(currentEra);
  const early = makeStory({ title: "Early", timeline: { eraId: finiteEra.id, year: yearIn(finiteEra) }, regionId: "ironmarch" });
  const middle = makeStory({
    title: "Middle",
    timeline: { eraId: currentEra.id, year: middleYear },
    regionId: "varrow",
    publishedAt: "2026-06-01T00:00:00.000Z",
  });
  const late = makeStory({
    title: "Late",
    timeline: { eraId: currentEra.id, year: middleYear + 1 },
    regionId: "old-varrow",
    access: "premium",
    publishedAt: "2025-01-01T00:00:00.000Z",
  });
  const draft = makeStory({ title: "Draft", status: "draft" });
  const all = [late, draft, early, middle];

  it("defaults to published stories in chronological order", () => {
    expect(applyStoryQuery(all, testRegions).map((s) => s.title)).toEqual(["Early", "Middle", "Late"]);
  });

  it("can include every status", () => {
    expect(applyStoryQuery(all, testRegions, { status: "any" })).toHaveLength(4);
  });

  it("filters by region including sub-regions", () => {
    const titles = applyStoryQuery(all, testRegions, { regionIds: ["saltcrown-coast"] }).map((s) => s.title);
    expect(titles).toEqual(["Middle", "Late"]);
  });

  it("filters by region without sub-regions", () => {
    const result = applyStoryQuery(all, testRegions, { regionIds: ["varrow"], includeSubregions: false });
    expect(result.map((s) => s.title)).toEqual(["Middle"]);
  });

  it("filters by era and year range (inclusive)", () => {
    expect(applyStoryQuery(all, testRegions, { eraIds: [finiteEra.id] }).map((s) => s.title)).toEqual(["Early"]);
    expect(applyStoryQuery(all, testRegions, { yearFrom: middleYear, yearTo: middleYear }).map((s) => s.title)).toEqual(["Middle"]);
  });

  it("filters by access level", () => {
    expect(applyStoryQuery(all, testRegions, { access: "premium" }).map((s) => s.title)).toEqual(["Late"]);
  });

  it("breaks same-year ties by order, then title", () => {
    const a = makeStory({ title: "B", timeline: { eraId: currentEra.id, year: middleYear, order: 2 } });
    const b = makeStory({ title: "A", timeline: { eraId: currentEra.id, year: middleYear, order: 1 } });
    const c = makeStory({ title: "C", timeline: { eraId: currentEra.id, year: middleYear, order: 1 } });
    expect(applyStoryQuery([a, c, b], testRegions).map((s) => s.title)).toEqual(["A", "C", "B"]);
  });

  it("sorts newest first by publish date", () => {
    expect(applyStoryQuery(all, testRegions, { sort: "newest" }).map((s) => s.title)).toEqual(["Middle", "Early", "Late"]);
  });
});
