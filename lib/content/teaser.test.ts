import { describe, expect, it } from "vitest";
import { splitTeaser } from "./teaser";

describe("splitTeaser", () => {
  const body = "First line.\n\nSecond\ncontinues.\n\n\n\nThird.\r\n\r\nFourth.";

  it("keeps the first N paragraphs", () => {
    expect(splitTeaser(body, 2)).toEqual({ teaser: "First line.\n\nSecond\ncontinues.", truncated: true });
  });

  it("reports no truncation when the body is short enough", () => {
    expect(splitTeaser(body, 4).truncated).toBe(false);
    expect(splitTeaser(body, 10).teaser.split("\n\n")).toHaveLength(4);
  });

  it("returns nothing for zero paragraphs", () => {
    expect(splitTeaser(body, 0)).toEqual({ teaser: "", truncated: true });
  });
});
