import { describe, expect, it } from "vitest";
import { chronologicalNeighbors, resolveStoryLinks } from "./links";
import { makeStory } from "./test-fixtures";

describe("resolveStoryLinks", () => {
  const a = makeStory({ title: "A" });
  const c = makeStory({ title: "C" });
  const b = makeStory({ title: "B", links: [{ targetId: c.id, kind: "sequel" }, { targetId: a.id, kind: "mentions" }] });
  const cWithBack = { ...c, links: [{ targetId: b.id, kind: "prequel" as const }] };
  const d = makeStory({ title: "D", links: [{ targetId: a.id, kind: "sequel" }] });

  it("resolves outgoing links in authored order", () => {
    const { outgoing } = resolveStoryLinks(b, [a, b, cWithBack, d]);
    expect(outgoing.map((l) => [l.story.title, l.kind])).toEqual([
      ["C", "sequel"],
      ["A", "mentions"],
    ]);
  });

  it("computes backlinks with the inverse kind", () => {
    const { backlinks } = resolveStoryLinks(a, [a, b, cWithBack, d]);
    expect(backlinks.map((l) => [l.story.title, l.kind])).toEqual([
      ["B", "mentions"],
      ["D", "prequel"],
    ]);
  });

  it("does not repeat a story that is already linked explicitly", () => {
    const { outgoing, backlinks } = resolveStoryLinks(cWithBack, [a, b, cWithBack, d]);
    expect(outgoing.map((l) => l.story.title)).toEqual(["B"]);
    expect(backlinks).toEqual([]);
  });

  it("skips targets that are not in the visible list (e.g. drafts)", () => {
    const { outgoing } = resolveStoryLinks(b, [a, b]);
    expect(outgoing.map((l) => l.story.title)).toEqual(["A"]);
  });
});

describe("chronologicalNeighbors", () => {
  const [x, y, z] = [makeStory(), makeStory(), makeStory()];

  it("returns previous and next", () => {
    expect(chronologicalNeighbors(y, [x, y, z])).toEqual({ previous: x, next: z });
  });

  it("returns null at the edges and for unknown stories", () => {
    expect(chronologicalNeighbors(x, [x, y, z]).previous).toBeNull();
    expect(chronologicalNeighbors(z, [x, y, z]).next).toBeNull();
    expect(chronologicalNeighbors(makeStory(), [x, y, z])).toEqual({ previous: null, next: null });
  });
});
