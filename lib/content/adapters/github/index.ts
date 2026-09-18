import type { z } from "zod";
import type { Repositories, StoryWriter } from "../../repository";
import { applyStoryQuery } from "../../query";
import {
  regionsFileSchema,
  storiesFileSchema,
  storyIdSchema,
  timelineFileSchema,
  worldMapFileSchema,
} from "../../schema";
import type { Story } from "../../types";
import {
  buildStory,
  checkStory,
  StoryConflictError,
  StoryNotFoundError,
  StoryValidationError,
  type StoryDraft,
} from "../../write";
import type { GitHubClient, TreeEntry } from "./client";

/** Paths inside the repository (same layout as the local files). */
const PATHS = {
  stories: "data/stories.json",
  regions: "data/regions.json",
  timeline: "data/timeline.json",
  map: "data/map.json",
  body: (id: string) => `content/stories/${id}.mdx`,
  coversDir: "public/covers",
};

export interface GitHubContentOptions {
  /** The published branch, e.g. "main". */
  base: string;
  /** The writer's working branch; merged into `base` through a pull request. */
  desk: string;
}

async function readJson<T extends z.ZodType>(client: GitHubClient, path: string, ref: string, schema: T): Promise<z.infer<T>> {
  const raw = await client.readFile(path, ref);
  if (raw === null) throw new Error(`${path} is missing from the repository.`);
  const parsed = schema.safeParse(JSON.parse(raw));
  if (!parsed.success) throw new Error(`Invalid content in ${path}:\n${parsed.error.message}`);
  return parsed.data;
}

/** The newest content: the desk branch while it has unpublished work, otherwise the published branch. */
async function latestCommit(client: GitHubClient, options: GitHubContentOptions): Promise<string> {
  const sha = (await client.branchHead(options.desk)) ?? (await client.branchHead(options.base));
  if (!sha) throw new Error(`Branch "${options.base}" not found in the content repository.`);
  return sha;
}

/**
 * Reads content straight from GitHub. Used by the writer's desk on the live
 * site, so it sees its own saves before they are merged and deployed.
 */
export function createGitHubRepositories(client: GitHubClient, options: GitHubContentOptions): Repositories {
  const ref = () => latestCommit(client, options);
  const readStories = async () => readJson(client, PATHS.stories, await ref(), storiesFileSchema);
  const world = {
    getRegions: async () => readJson(client, PATHS.regions, await ref(), regionsFileSchema),
    getTimeline: async () => readJson(client, PATHS.timeline, await ref(), timelineFileSchema),
    getMap: async () => readJson(client, PATHS.map, await ref(), worldMapFileSchema),
  };
  return {
    world,
    stories: {
      async list(query) {
        const [stories, regions] = await Promise.all([readStories(), world.getRegions()]);
        return applyStoryQuery(stories, regions, query);
      },
      getById: async (id) => (await readStories()).find((s) => s.id === id) ?? null,
      getBySlug: async (slug) => (await readStories()).find((s) => s.slug === slug) ?? null,
      async getBody(id) {
        if (!storyIdSchema.safeParse(id).success) return null;
        return client.readFile(PATHS.body(id), await ref());
      },
    },
  };
}

/**
 * Saves each story as one commit on the desk branch and makes sure a pull
 * request to the published branch is open. The "Publish content" workflow
 * validates that pull request and merges it; Vercel then deploys.
 */
export function createGitHubStoryWriter(client: GitHubClient, options: GitHubContentOptions, clock: () => Date = () => new Date()): StoryWriter {
  // A cover chosen in the same form is staged and committed with its story.
  const pendingCovers = new Map<string, { bytes: Uint8Array; extension: string }>();

  async function save(id: string, draft: StoryDraft, body: string, expectedUpdatedAt?: string): Promise<Story> {
    if (!storyIdSchema.safeParse(id).success) throw new StoryNotFoundError(id);

    // Another save can move the branch between our read and our write; start over if so.
    for (let attempt = 0; attempt < 3; attempt++) {
      const deskHead = await client.branchHead(options.desk);
      const parent = deskHead ?? (await client.branchHead(options.base));
      if (!parent) throw new Error(`Branch "${options.base}" not found in the content repository.`);

      const [stories, regions, timeline] = await Promise.all([
        readJson(client, PATHS.stories, parent, storiesFileSchema),
        readJson(client, PATHS.regions, parent, regionsFileSchema),
        readJson(client, PATHS.timeline, parent, timelineFileSchema),
      ]);
      const existing = stories.find((s) => s.id === id);
      if (expectedUpdatedAt === undefined && existing) throw new StoryValidationError([{ field: "form", message: "This story already exists." }]);
      if (expectedUpdatedAt !== undefined && !existing) throw new StoryNotFoundError(id);
      if (existing && existing.updatedAt !== expectedUpdatedAt) throw new StoryConflictError();

      const story = buildStory({ id, draft, body, now: clock().toISOString(), existing });
      const errors = checkStory(story, { stories, regions, timeline });
      if (errors.length) throw new StoryValidationError(errors);
      const next = existing ? stories.map((s) => (s.id === id ? story : s)) : [...stories, story];

      const entries: TreeEntry[] = [
        { path: PATHS.body(id), mode: "100644", type: "blob", sha: await client.createBlob(body.endsWith("\n") ? body : `${body}\n`) },
        { path: PATHS.stories, mode: "100644", type: "blob", sha: await client.createBlob(`${JSON.stringify(next, null, 2)}\n`) },
      ];
      const cover = pendingCovers.get(id);
      if (cover) {
        const file = `${id}.${cover.extension}`;
        // One cover per story: remove other formats of the same cover.
        for (const old of await client.listDirectory(PATHS.coversDir, parent)) {
          if (old.startsWith(`${id}.`) && old !== file) entries.push({ path: `${PATHS.coversDir}/${old}`, mode: "100644", type: "blob", sha: null });
        }
        entries.push({ path: `${PATHS.coversDir}/${file}`, mode: "100644", type: "blob", sha: await client.createBlob(cover.bytes) });
      }

      const tree = await client.createTree(await client.commitTree(parent), entries);
      const verb = existing ? (story.status !== existing.status ? statusVerb(story) : "Edit") : "Add";
      const commit = await client.createCommit(`content: ${verb} "${story.title}"`, tree, parent);

      const moved = deskHead ? await client.fastForward(options.desk, commit) : await client.createBranch(options.desk, commit);
      if (!moved) continue;

      pendingCovers.delete(id);
      await ensurePullRequest(client, options);
      return story;
    }
    throw new StoryConflictError();
  }

  return {
    create: (id, draft, body) => save(id, draft, body),
    update: (id, draft, body, expectedUpdatedAt) => save(id, draft, body, expectedUpdatedAt),
    async saveCover(storyId, image) {
      if (!storyIdSchema.safeParse(storyId).success) throw new StoryNotFoundError(storyId);
      if (!/^(jpg|png|webp|avif)$/.test(image.extension)) throw new Error("Unsupported image type.");
      pendingCovers.set(storyId, { bytes: image.bytes, extension: image.extension });
      return { src: `/covers/${storyId}.${image.extension}`, width: image.width, height: image.height };
    },
  };
}

function statusVerb(story: Story) {
  return story.status === "published" ? "Publish" : story.status === "archived" ? "Archive" : "Unpublish";
}

async function ensurePullRequest(client: GitHubClient, options: GitHubContentOptions) {
  if (await client.findOpenPullRequest(options.desk, options.base)) return;
  await client.openPullRequest(
    options.desk,
    options.base,
    "Content from the writer's desk",
    "Opened automatically by the writer's desk. The *Publish content* workflow checks these changes and merges them; Vercel then deploys them.\n\nOnly content files (`data/`, `content/`, `public/covers/`) may change in this pull request.",
  );
}

/** Open pull request with unpublished desk changes, if any. */
export async function findPendingPublication(client: GitHubClient, options: GitHubContentOptions) {
  return client.findOpenPullRequest(options.desk, options.base);
}
