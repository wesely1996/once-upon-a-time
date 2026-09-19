import type { CoverStore, StoryHistory, StoryRepository, StoryWriter, WorldRepository } from "../../repository";
import { applyStoryQuery } from "../../query";
import { storyIdSchema } from "../../schema";
import type { Story } from "../../types";
import {
  buildStory,
  checkStory,
  CoversUnavailableError,
  draftFromStory,
  StoryConflictError,
  StoryNotFoundError,
  StoryValidationError,
  type StoryDraft,
} from "../../write";
import type { ContentSnapshot, ContentStore } from "./store";

export interface KvContentOptions {
  /** Nations, eras and maps: these stay in the repository's files. */
  world: WorldRepository;
  /** The content to start from when the store is empty (the repository's story files). */
  seed: () => Promise<{ stories: Story[]; bodies: Record<string, string> }>;
  /** Null when cover uploads aren't available in this environment. */
  covers: CoverStore | null;
  clock?: () => Date;
}

/** How many times a save is retried when another save lands first. */
const ATTEMPTS = 3;

/**
 * Stories in a database: saves are live at once (the caller refreshes the
 * cached pages), and every save keeps the version it replaced.
 */
export function createKvContent(store: ContentStore, options: KvContentOptions) {
  const clock = options.clock ?? (() => new Date());

  /** The stored content, seeding the store from the repository's files the first time. */
  async function snapshot(): Promise<ContentSnapshot> {
    const current = await store.read();
    if (current) return current;
    const initial = await options.seed();
    await store.seed(initial.stories, initial.bodies);
    const seeded = await store.read();
    if (!seeded) throw new Error("The story database could not be filled with the initial stories.");
    return seeded;
  }

  const stories: StoryRepository = {
    async list(query) {
      const [{ stories }, regions] = await Promise.all([snapshot(), options.world.getRegions()]);
      return applyStoryQuery(stories, regions, query);
    },
    getById: async (id) => (await snapshot()).stories.find((s) => s.id === id) ?? null,
    getBySlug: async (slug) => (await snapshot()).stories.find((s) => s.slug === slug) ?? null,
    async getBody(id) {
      if (!storyIdSchema.safeParse(id).success) return null;
      await snapshot();
      return store.getBody(id);
    },
  };

  async function save(id: string, draft: StoryDraft, body: string, expectedUpdatedAt?: string): Promise<Story> {
    if (!storyIdSchema.safeParse(id).success) throw new StoryNotFoundError(id);

    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const [{ version, stories }, regions, timeline] = await Promise.all([
        snapshot(),
        options.world.getRegions(),
        options.world.getTimeline(),
      ]);
      const existing = stories.find((s) => s.id === id);
      if (expectedUpdatedAt === undefined && existing) throw new StoryValidationError([{ field: "form", message: "This story already exists." }]);
      if (expectedUpdatedAt !== undefined && !existing) throw new StoryNotFoundError(id);
      if (existing && existing.updatedAt !== expectedUpdatedAt) throw new StoryConflictError();

      const story = buildStory({ id, draft, body, now: clock().toISOString(), existing });
      const errors = checkStory(story, { stories, regions, timeline });
      if (errors.length) throw new StoryValidationError(errors);

      const previous = existing ? { savedAt: existing.updatedAt, story: existing, body: (await store.getBody(id)) ?? "" } : undefined;
      const next = existing ? stories.map((s) => (s.id === id ? story : s)) : [...stories, story];
      const text = body.endsWith("\n") ? body : `${body}\n`;
      // Another save landed between our read and our write: read again and redo the checks.
      if (await store.commit(version, { stories: next, id, body: text, previous })) return story;
    }
    throw new StoryConflictError();
  }

  const writer: StoryWriter = {
    create: (id, draft, body) => save(id, draft, body),
    update: (id, draft, body, expectedUpdatedAt) => save(id, draft, body, expectedUpdatedAt),
    async saveCover(storyId, image) {
      if (!storyIdSchema.safeParse(storyId).success) throw new StoryNotFoundError(storyId);
      if (!options.covers) throw new CoversUnavailableError();
      return options.covers.save(storyId, image);
    },
  };

  const history: StoryHistory = {
    async list(id) {
      if (!storyIdSchema.safeParse(id).success) return [];
      return store.history(id);
    },
    async restore(id, savedAt, expectedUpdatedAt) {
      const revision = (await history.list(id)).find((r) => r.savedAt === savedAt);
      if (!revision) throw new StoryNotFoundError(id);
      const current = (await snapshot()).stories.find((s) => s.id === id);
      if (!current) throw new StoryNotFoundError(id);
      // Restoring changes the text and details, never who the story belongs to or whether it's published.
      const author = current.authorId ? { id: current.authorId, name: current.authorName ?? "" } : undefined;
      return save(id, { ...draftFromStory(revision.story), status: current.status, author }, revision.body, expectedUpdatedAt);
    },
  };

  return { stories, writer, history };
}
