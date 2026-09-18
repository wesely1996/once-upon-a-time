import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { StoryConflictError, StoryValidationError, type StoryDraft } from "../../write";
import { createGitHubClient } from "./client";
import { createFakeGitHub } from "./fake-github";
import { createGitHubRepositories, createGitHubStoryWriter, findPendingPublication } from "./index";

const NEW_ID = "01M2V0000000000000000000AA";
const LAMP_ID = "01M2TZKSEC50JJ5MAH78S5RB7C";
const options = { base: "main", desk: "content/desk" };

/** The real seed content, as files in the fake repository. */
function seedFiles() {
  const files: Record<string, string> = {};
  for (const name of ["stories.json", "regions.json", "timeline.json", "maps.json"]) {
    files[`data/${name}`] = readFileSync(path.join("data", name), "utf8");
  }
  for (const name of readdirSync(path.join("content", "stories"))) {
    files[`content/stories/${name}`] = readFileSync(path.join("content", "stories", name), "utf8");
  }
  return files;
}

const draft: StoryDraft = {
  slug: "the-salt-oath",
  title: "The Salt Oath",
  timeline: { eraId: "age-of-crowns", year: 1246 },
  regionId: "silka",
  links: [{ targetId: LAMP_ID, kind: "sequel" }],
  access: "free",
  status: "published",
};

let github: ReturnType<typeof createFakeGitHub>;
let client: ReturnType<typeof createGitHubClient>;
let tick: number;
const clock = () => new Date(Date.UTC(2026, 8, 18, 12, 0, tick++));

beforeEach(() => {
  github = createFakeGitHub(seedFiles());
  client = createGitHubClient({ token: "test", repo: "wesely1996/once-upon-a-time", fetch: github.fetch, apiUrl: "https://github.test" });
  tick = 0;
});

describe("GitHub story writer", () => {
  it("commits a new story to the desk branch and opens one pull request", async () => {
    const mainBefore = github.refs.get("main");
    const writer = createGitHubStoryWriter(client, options, clock);
    await writer.create(NEW_ID, draft, "The jar was empty.");

    expect(github.refs.get("main")).toBe(mainBefore); // nothing lands on main directly
    expect(github.read("content/desk", `content/stories/${NEW_ID}.mdx`)).toBe("The jar was empty.\n");
    const index = JSON.parse(github.read("content/desk", "data/stories.json")!);
    expect(index.map((s: { id: string }) => s.id)).toContain(NEW_ID);
    expect(github.commitMessage("content/desk")).toBe('content: Add "The Salt Oath"');
    expect(github.pulls).toEqual([expect.objectContaining({ head: "content/desk", base: "main" })]);

    // A second save stacks on the desk branch and reuses the open pull request.
    const saved = JSON.parse(github.read("content/desk", "data/stories.json")!).find((s: { id: string }) => s.id === NEW_ID);
    await writer.update(NEW_ID, { ...draft, subtitle: "A pinch for every captain." }, "The jar was empty.", saved.updatedAt);
    expect(github.pulls).toHaveLength(1);
    expect(github.commitMessage("content/desk")).toBe('content: Edit "The Salt Oath"');
    expect(await findPendingPublication(client, options)).toMatchObject({ number: 1 });
  });

  it("reads the desk branch first, so the desk sees its own unpublished saves", async () => {
    const repos = createGitHubRepositories(client, options);
    expect(await repos.stories.getById(NEW_ID)).toBeNull();
    await createGitHubStoryWriter(client, options, clock).create(NEW_ID, draft, "Body.");
    expect((await repos.stories.getById(NEW_ID))?.title).toBe("The Salt Oath");
    expect(await repos.stories.getBody(NEW_ID)).toBe("Body.\n");
    expect(await repos.stories.list()).toHaveLength(4);
    expect(await repos.world.getRegions()).toHaveLength(38);
    expect((await repos.world.getMaps()).map((m) => m.id)).toEqual(["vermunt", "zarkatal"]);
  });

  it("refuses stale edits and invalid stories without committing anything", async () => {
    const writer = createGitHubStoryWriter(client, options, clock);
    await expect(writer.update(LAMP_ID, { ...draft, slug: "the-last-lamp-of-varrow", links: [] }, "x", "2020-01-01T00:00:00.000Z")).rejects.toBeInstanceOf(StoryConflictError);
    await expect(writer.create(NEW_ID, { ...draft, slug: "the-last-lamp-of-varrow" }, "x")).rejects.toBeInstanceOf(StoryValidationError);
    expect(github.refs.has("content/desk")).toBe(false);
    expect(github.pulls).toHaveLength(0);
  });

  it("retries when another save moves the branch in between", async () => {
    const writer = createGitHubStoryWriter(client, options, clock);
    await writer.create(NEW_ID, draft, "First.");
    let raced = false;
    github.hooks.beforeFastForward = (branch) => {
      if (!raced) {
        raced = true;
        github.advance(branch);
      }
    };
    const saved = JSON.parse(github.read("content/desk", "data/stories.json")!).find((s: { id: string }) => s.id === NEW_ID);
    await writer.update(NEW_ID, draft, "Second.", saved.updatedAt);
    expect(raced).toBe(true);
    expect(github.read("content/desk", `content/stories/${NEW_ID}.mdx`)).toBe("Second.\n");
  });

  it("commits a staged cover with its story and removes older formats", async () => {
    const writer = createGitHubStoryWriter(client, options, clock);
    const png = await writer.saveCover(NEW_ID, { bytes: new Uint8Array([1, 2]), extension: "png", width: 600, height: 900 });
    expect(png).toEqual({ src: `/covers/${NEW_ID}.png`, width: 600, height: 900 });
    expect(github.refs.has("content/desk")).toBe(false); // nothing committed until the story is saved
    const story = await writer.create(NEW_ID, { ...draft, cover: { ...png, alt: "A jar of salt" } }, "Body.");
    expect(github.paths("content/desk")).toContain(`public/covers/${NEW_ID}.png`);

    await writer.saveCover(NEW_ID, { bytes: new Uint8Array([3]), extension: "webp", width: 600, height: 900 });
    await writer.update(NEW_ID, draft, "Body.", story.updatedAt);
    const covers = github.paths("content/desk").filter((p) => p.startsWith("public/covers/"));
    expect(covers).toEqual([`public/covers/${NEW_ID}.webp`]);
  });
});
