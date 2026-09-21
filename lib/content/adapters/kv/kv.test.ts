import { describe, expect, it, vi } from "vitest";
import type { CoverStore } from "../../repository";
import type { Story } from "../../types";
import { CoversUnavailableError, StoryConflictError, StoryValidationError, type StoryDraft } from "../../write";
import { currentEra, fixtureContentPaths, yearIn } from "../../test-fixtures";
import { createFsWorld, readFsContent } from "../fs";
import { createKvStories } from "./index";
import { createMemoryDocumentStore, HISTORY_LIMIT, type DocumentStore } from "./store";

const NEW_ID = "01M2V0000000000000000000AA";
const LAMP_ID = "01M2TZKSEC50JJ5MAH78S5RB7C";

const draft: StoryDraft = {
  slug: "the-salt-oath",
  title: "The Salt Oath",
  timeline: { eraId: currentEra.id, year: yearIn(currentEra) },
  regionId: "silka",
  links: [{ targetId: LAMP_ID, kind: "prequel" }],
  access: "free",
  status: "published",
};

/** A database backend over an in-memory store, seeded from the repository's real content. */
const paths = fixtureContentPaths();

function setup({ store = createMemoryDocumentStore<Story>(), covers = null as CoverStore | null } = {}) {
  let now = Date.parse("2026-09-19T12:00:00.000Z");
  const seed = vi.fn(() => readFsContent(paths));
  const content = createKvStories(store, {
    world: createFsWorld(paths),
    seed,
    covers,
    clock: () => new Date((now += 60_000)),
  });
  return { ...content, seed, store };
}

describe("stories in the database", () => {
  it("fills an empty database from the story files on first read, once", async () => {
    const files = await readFsContent(paths);
    const { stories, seed, store } = setup();

    expect(await stories.list({ status: "any" })).toHaveLength(files.stories.length);
    expect(await stories.getBody(LAMP_ID)).toBe(files.bodies[LAMP_ID]);
    expect(seed).toHaveBeenCalledTimes(1);

    // Another server instance on the same store finds it filled.
    const other = setup({ store });
    await other.stories.list();
    expect(other.seed).not.toHaveBeenCalled();
  });

  it("makes a saved story readable at once", async () => {
    const { stories, writer } = setup();
    const story = await writer.create(NEW_ID, draft, "One two three.");

    expect(story).toMatchObject({ id: NEW_ID, wordCount: 3, publishedAt: story.updatedAt });
    expect((await stories.getBySlug("the-salt-oath"))?.id).toBe(NEW_ID);
    expect(await stories.getBody(NEW_ID)).toBe("One two three.\n");
  });

  it("keeps the replaced version in the story's history, newest first", async () => {
    const { writer, history } = setup();
    const first = await writer.create(NEW_ID, draft, "First.");
    const second = await writer.update(NEW_ID, { ...draft, title: "The Salt Oath, Revised" }, "Second.", first.updatedAt);
    await writer.update(NEW_ID, draft, "Third.", second.updatedAt);

    const revisions = await history.list(NEW_ID);
    expect(revisions.map((r) => r.body)).toEqual(["Second.\n", "First.\n"]);
    expect(revisions[0]).toMatchObject({ savedAt: second.updatedAt, story: { title: "The Salt Oath, Revised" } });
  });

  it(`keeps at most ${HISTORY_LIMIT} earlier versions`, async () => {
    const { writer, history } = setup();
    let story = await writer.create(NEW_ID, draft, "Version 0.");
    for (let i = 1; i <= HISTORY_LIMIT + 3; i++) story = await writer.update(NEW_ID, draft, `Version ${i}.`, story.updatedAt);

    const revisions = await history.list(NEW_ID);
    expect(revisions).toHaveLength(HISTORY_LIMIT);
    expect(revisions[0].body).toBe(`Version ${HISTORY_LIMIT + 2}.\n`);
  });

  it("refuses to save over a newer version", async () => {
    const { writer, stories } = setup();
    const created = await writer.create(NEW_ID, draft, "Mine.");
    await writer.update(NEW_ID, draft, "Theirs.", created.updatedAt);

    await expect(writer.update(NEW_ID, draft, "Stale.", created.updatedAt)).rejects.toBeInstanceOf(StoryConflictError);
    expect(await stories.getBody(NEW_ID)).toBe("Theirs.\n");
  });

  it("checks a story against the others before saving", async () => {
    const { writer, stories } = setup();
    const error = await writer.create(NEW_ID, { ...draft, slug: "the-last-lamp-of-varrow" }, "Body.").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(StoryValidationError);
    expect((error as StoryValidationError).errors.map((e) => e.field)).toContain("slug");
    expect(await stories.getById(NEW_ID)).toBeNull();
  });

  it("redoes a save when another save lands between reading and writing", async () => {
    const store = createMemoryDocumentStore<Story>();
    const racing: DocumentStore<Story> = { ...store, commit: vi.fn().mockResolvedValueOnce(false).mockImplementation(store.commit) };
    const { writer, stories } = setup({ store: racing });

    await writer.create(NEW_ID, draft, "Body.");
    expect(racing.commit).toHaveBeenCalledTimes(2);
    expect(await stories.getById(NEW_ID)).not.toBeNull();
  });

  it("gives up with a conflict if the database keeps moving", async () => {
    const store = createMemoryDocumentStore<Story>();
    const { writer } = setup({ store: { ...store, commit: async () => false } });
    await expect(writer.create(NEW_ID, draft, "Body.")).rejects.toBeInstanceOf(StoryConflictError);
  });

  it("restores an earlier version's text and details, keeping the current status", async () => {
    const { writer, history, stories } = setup();
    const first = await writer.create(NEW_ID, { ...draft, status: "draft" }, "The original.");
    const current = await writer.update(NEW_ID, { ...draft, title: "Renamed", status: "published" }, "Rewritten.", first.updatedAt);

    const restored = await history.restore(NEW_ID, first.updatedAt, current.updatedAt);
    expect(restored).toMatchObject({ title: "The Salt Oath", status: "published", publishedAt: current.publishedAt });
    expect(await stories.getBody(NEW_ID)).toBe("The original.\n");
    // The version it replaced can be restored in turn.
    expect((await history.list(NEW_ID))[0]).toMatchObject({ savedAt: current.updatedAt, body: "Rewritten.\n" });
  });

  it("keeps a story's author through edits and restores, unless it's reassigned", async () => {
    const { writer, history } = setup();
    const author = { id: "google:ada", name: "Ada" };
    const first = await writer.create(NEW_ID, { ...draft, author }, "One.");
    const second = await writer.update(NEW_ID, draft, "Two.", first.updatedAt);
    expect(second).toMatchObject({ authorId: "google:ada", authorName: "Ada" });

    const reassigned = await writer.update(NEW_ID, { ...draft, author: { id: "github:9", name: "Bo" } }, "Three.", second.updatedAt);
    // Restoring a version from before the reassignment doesn't hand the story back.
    const restored = await history.restore(NEW_ID, first.updatedAt, reassigned.updatedAt);
    expect(restored).toMatchObject({ authorId: "github:9", authorName: "Bo" });
  });

  it("won't restore over changes made since the page was opened", async () => {
    const { writer, history } = setup();
    const first = await writer.create(NEW_ID, draft, "One.");
    const second = await writer.update(NEW_ID, draft, "Two.", first.updatedAt);
    await writer.update(NEW_ID, draft, "Three.", second.updatedAt);

    await expect(history.restore(NEW_ID, first.updatedAt, second.updatedAt)).rejects.toBeInstanceOf(StoryConflictError);
  });

  it("stores covers through the cover store, and says so when there is none", async () => {
    const image = { bytes: new Uint8Array([1, 2, 3]), extension: "webp", width: 400, height: 600 };
    await expect(setup().writer.saveCover(NEW_ID, image)).rejects.toBeInstanceOf(CoversUnavailableError);

    const covers: CoverStore = { save: async (id) => ({ src: `https://example.test/covers/${id}.webp`, width: 400, height: 600 }) };
    expect(await setup({ covers }).writer.saveCover(NEW_ID, image)).toMatchObject({ src: `https://example.test/covers/${NEW_ID}.webp` });
  });

  it("only looks up well-formed story ids", async () => {
    const { stories, history } = setup();
    expect(await stories.getBody("../../secrets")).toBeNull();
    expect(await history.list("not-an-id")).toEqual([]);
  });
});
