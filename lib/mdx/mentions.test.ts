import { describe, expect, it } from "vitest";
import { splitMentions, type MentionIndex } from "./mentions";

const index: MentionIndex = new Map([
  ["ilse-marrow", { href: "/world/characters/ilse-marrow", label: "Ilse Marrow", kind: "character" as const }],
  ["varrow", { href: "/world/locations/varrow", label: "Varrow", kind: "location" as const }],
  ["the-last-lamp", { href: "/stories/the-last-lamp", label: "The Last Lamp", kind: "story" as const }],
]);

const parts = (text: string) =>
  splitMentions(text, index).map((node) => (node.type === "text" ? node.value : `[${node.children[0].value}](${node.url})`));

describe("@mentions", () => {
  it("turns a known address into a link that reads as the name", () => {
    expect(parts("The lamps of @varrow.")).toEqual(["The lamps of ", "[Varrow](/world/locations/varrow)", "."]);
    expect(parts("@ilse-marrow went home.")).toEqual(["[Ilse Marrow](/world/characters/ilse-marrow)", " went home."]);
    expect(parts("See @the-last-lamp.")).toEqual(["See ", "[The Last Lamp](/stories/the-last-lamp)", "."]);
  });

  it("links several mentions in one line", () => {
    expect(parts("@ilse-marrow of @varrow")).toEqual([
      "[Ilse Marrow](/world/characters/ilse-marrow)",
      " of ",
      "[Varrow](/world/locations/varrow)",
    ]);
  });

  it("leaves anything that isn't a known address exactly as written", () => {
    for (const text of ["@nobody lives here", "write to ilse@varrow.test", "an @ on its own", "@Varrow in capitals"]) {
      expect(parts(text)).toEqual([text]);
    }
  });

  it("reads a trailing hyphen or punctuation as text, not part of the address", () => {
    expect(parts("@varrow-")).toEqual(["[Varrow](/world/locations/varrow)", "-"]);
    expect(parts("(@varrow)")).toEqual(["(", "[Varrow](/world/locations/varrow)", ")"]);
  });
});
