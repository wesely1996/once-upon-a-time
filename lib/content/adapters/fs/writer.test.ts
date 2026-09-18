import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { StoryConflictError, StoryNotFoundError, StoryValidationError, type StoryDraft } from "../../write";
import { createFsRepositories } from "./index";
import { createContentPaths, type ContentPaths } from "./paths";
import { createFsStoryWriter } from "./writer";

const NEW_ID = "01M2V0000000000000000000AA";
const OTHER_ID = "01M2V0000000000000000000BB";
const LAMP_ID = "01M2TZKSEC50JJ5MAH78S5RB7C";

const draft: StoryDraft = {
  slug: "the-salt-oath",
  title: "The Salt Oath",
  timeline: { eraId: "age-of-crowns", year: 1250 },
  regionId: "varrow",
  links: [{ targetId: LAMP_ID, kind: "prequel" }],
  access: "free",
  status: "draft",
};

let root: string;
let paths: ContentPaths;
const readIndex = async () => JSON.parse(await readFile(paths.stories, "utf8")) as { id: string; slug: string; updatedAt: string }[];

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "vermunt-"));
  await cp(path.join(process.cwd(), "data"), path.join(root, "data"), { recursive: true });
  await cp(path.join(process.cwd(), "content"), path.join(root, "content"), { recursive: true });
  paths = createContentPaths(root);
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("fs story writer", () => {
  it("creates a story: body file, index entry and derived fields", async () => {
    const writer = createFsStoryWriter(paths, () => new Date("2026-09-18T12:00:00.000Z"));
    const story = await writer.create(NEW_ID, draft, "One two three.");

    expect(await readFile(paths.storyBody(NEW_ID), "utf8")).toBe("One two three.\n");
    const index = await readIndex();
    expect(index).toHaveLength(4);
    expect(index.at(-1)).toMatchObject({ id: NEW_ID, slug: "the-salt-oath", wordCount: 3, excerpt: "One two three." });
    expect(story.updatedAt).toBe("2026-09-18T12:00:00.000Z");

    // …and the read side sees it.
    const repos = createFsRepositories(paths);
    expect((await repos.stories.getBySlug("the-salt-oath"))?.id).toBe(NEW_ID);
    expect(await repos.stories.list()).toHaveLength(3); // still a draft
  });

  it("updates only with the version the writer opened", async () => {
    let now = Date.parse("2026-09-18T12:00:00.000Z");
    const writer = createFsStoryWriter(paths, () => new Date((now += 1000)));
    const created = await writer.create(NEW_ID, draft, "Body.");

    const updated = await writer.update(NEW_ID, { ...draft, status: "published" }, "New body.", created.updatedAt);
    expect(updated.publishedAt).toBe(updated.updatedAt);

    await expect(writer.update(NEW_ID, draft, "Stale edit.", created.updatedAt)).rejects.toBeInstanceOf(StoryConflictError);
    expect(await readFile(paths.storyBody(NEW_ID), "utf8")).toBe("New body.\n");
  });

  it("leaves every file untouched when validation fails", async () => {
    const writer = createFsStoryWriter(paths);
    const before = await readFile(paths.stories, "utf8");
    const error = await writer.create(NEW_ID, { ...draft, slug: "the-last-lamp-of-varrow" }, "Body.").catch((e) => e);
    expect(error).toBeInstanceOf(StoryValidationError);
    expect((error as StoryValidationError).errors.map((e) => e.field)).toEqual(["slug"]);
    expect(await readFile(paths.stories, "utf8")).toBe(before);
    await expect(readFile(paths.storyBody(NEW_ID), "utf8")).rejects.toThrow();
  });

  it("serialises concurrent writes so none are lost", async () => {
    const writer = createFsStoryWriter(paths);
    await Promise.all([
      writer.create(NEW_ID, draft, "A."),
      writer.create(OTHER_ID, { ...draft, slug: "another-tale" }, "B."),
    ]);
    expect((await readIndex()).map((s) => s.id)).toEqual(expect.arrayContaining([NEW_ID, OTHER_ID]));
    expect((await readdir(path.dirname(paths.stories))).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });

  it("refuses ids that aren't ULIDs (no path tricks) and unknown stories", async () => {
    const writer = createFsStoryWriter(paths);
    await expect(writer.create("../../etc/passwd", draft, "x")).rejects.toBeInstanceOf(StoryNotFoundError);
    await expect(writer.update(NEW_ID, draft, "x", "2026-01-01T00:00:00.000Z")).rejects.toBeInstanceOf(StoryNotFoundError);
    await expect(writer.create(LAMP_ID, draft, "x")).rejects.toBeInstanceOf(StoryValidationError);
  });

  it("keeps one cover per story, replacing older formats", async () => {
    const writer = createFsStoryWriter(paths);
    const bytes = new Uint8Array([1, 2, 3]);
    await writer.saveCover(NEW_ID, { bytes, extension: "png", width: 800, height: 1200 });
    const cover = await writer.saveCover(NEW_ID, { bytes, extension: "webp", width: 600, height: 900 });
    expect(cover).toEqual({ src: `/covers/${NEW_ID}.webp`, width: 600, height: 900 });
    expect(await readdir(paths.coversDir)).toEqual([`${NEW_ID}.webp`]);
    await expect(writer.saveCover(NEW_ID, { bytes, extension: "svg", width: 1, height: 1 })).rejects.toThrow();
  });
});
