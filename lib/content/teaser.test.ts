import { describe, expect, it } from "vitest";
import { splitStory, splitTeaser } from "./teaser";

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

describe("splitStory", () => {
  const body = "One.\n\nTwo.\n\nThree.\n\nFour.";

  it("splits into teaser and rest without losing or repeating text", () => {
    const { teaser, rest } = splitStory(body, 2);
    expect(teaser).toBe("One.\n\nTwo.");
    expect(rest).toBe("Three.\n\nFour.");
    expect(`${teaser}\n\n${rest}`).toBe(body);
  });

  it("returns an empty rest when the teaser covers everything", () => {
    expect(splitStory(body, 9).rest).toBe("");
  });
});
