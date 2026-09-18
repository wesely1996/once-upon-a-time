import { describe, expect, it } from "vitest";
import { parseLibrarySearchParams, toLibrarySearchParams } from "./search-params";

describe("parseLibrarySearchParams", () => {
  it("defaults to chronological with no filters", () => {
    expect(parseLibrarySearchParams({})).toEqual({ sort: "chronological" });
  });

  it("parses regions, eras, years and sort", () => {
    expect(
      parseLibrarySearchParams({ region: "varrow,ironmarch", era: ["age-of-crowns"], from: "-40", to: "1300", sort: "newest" }),
    ).toEqual({
      sort: "newest",
      regionIds: ["varrow", "ironmarch"],
      eraIds: ["age-of-crowns"],
      yearFrom: -40,
      yearTo: 1300,
    });
  });

  it("drops malformed values instead of throwing", () => {
    expect(
      parseLibrarySearchParams({ region: "../etc/passwd", era: "Bad Era", from: "12abc", to: "9999999", sort: "random" }),
    ).toEqual({ sort: "chronological" });
  });
});

describe("toLibrarySearchParams", () => {
  it("omits defaults and round-trips", () => {
    const query = { sort: "title" as const, regionIds: ["varrow"], yearFrom: 100 };
    const qs = toLibrarySearchParams(query);
    expect(qs).toBe("region=varrow&from=100&sort=title");
    expect(parseLibrarySearchParams(Object.fromEntries(new URLSearchParams(qs)))).toEqual(query);
    expect(toLibrarySearchParams({ sort: "chronological" })).toBe("");
  });
});
