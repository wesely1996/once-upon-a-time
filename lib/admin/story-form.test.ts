import { describe, expect, it } from "vitest";
import { mdxComponentNames, parseStoryForm, storyFormError } from "./story-form";

const LAMP_ID = "01M2TZKSEC50JJ5MAH78S5RB7C";

function form(overrides: Record<string, string | File> = {}) {
  const data = new FormData();
  const fields: Record<string, string | File> = {
    storyId: "",
    expectedUpdatedAt: "",
    title: " The Salt Oath ",
    slug: "the-salt-oath",
    subtitle: "",
    excerpt: "",
    status: "draft",
    access: "free",
    teaserParagraphs: "",
    eraId: "age-of-crowns",
    year: "1250",
    order: "",
    label: "",
    regionId: "varrow",
    links: JSON.stringify([{ targetId: LAMP_ID, kind: "prequel" }]),
    tags: "Ilse-Marrow, fog, fog ,",
    body: "Line one.\r\n\r\nLine two.",
    coverAlt: "",
    coverCredit: "",
    existingCover: "",
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("parseStoryForm", () => {
  it("turns a valid form into a draft", () => {
    const result = parseStoryForm(form());
    expect(result).toMatchObject({
      ok: true,
      id: undefined,
      body: "Line one.\n\nLine two.",
      draft: {
        title: "The Salt Oath",
        slug: "the-salt-oath",
        timeline: { eraId: "age-of-crowns", year: 1250 },
        links: [{ targetId: LAMP_ID, kind: "prequel" }],
        tags: ["ilse-marrow", "fog"],
      },
      cover: { remove: false, file: undefined },
    });
  });

  it("maps problems to the fields that show them", () => {
    const result = parseStoryForm(form({ title: "", year: "twelve", eraId: "", body: "  ", links: "{broken" }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.field).sort()).toEqual(["body", "links", "timeline.eraId", "timeline.year", "title"]);
    }
  });

  it("rejects ids that aren't story ids", () => {
    const result = parseStoryForm(form({ storyId: "../../etc" }));
    expect(result.ok).toBe(false);
  });

  it("picks up a new cover file and keeps an existing cover", () => {
    const existing = { src: "/covers/x.webp", alt: "Old", width: 10, height: 20 };
    const file = new File([new Uint8Array([1])], "cover.png", { type: "image/png" });
    const result = parseStoryForm(form({ cover: file, existingCover: JSON.stringify(existing), coverAlt: "A lamp in fog" }));
    expect(result.ok && result.cover).toMatchObject({ alt: "A lamp in fog", existing, file: expect.any(File) });
  });
});

describe("storyFormError", () => {
  it("keeps the first message per field and the submitted text", () => {
    const state = storyFormError(form(), [
      { field: "slug", message: "Taken." },
      { field: "slug", message: "Second." },
    ]);
    expect(state.fieldErrors).toEqual({ slug: "Taken." });
    expect(state.values?.title).toBe(" The Salt Oath ");
    expect(state.message).toBe("One thing needs fixing before this can be saved.");
  });
});

describe("mdxComponentNames", () => {
  it("finds capitalised JSX tags outside code", () => {
    expect(mdxComponentNames("Hi <Aside>x</Aside> and <StoryLink to='a' />\n\n```\n<NotThis />\n```\n`<NorThis>`")).toEqual([
      "Aside",
      "StoryLink",
    ]);
  });
});
