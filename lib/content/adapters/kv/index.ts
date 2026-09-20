import type {
  CoverStore,
  StoryHistory,
  StoryRepository,
  StoryWriter,
  WorldEntryRepository,
  WorldEntryWriter,
  WorldRepository,
} from "../../repository";
import { applyStoryQuery } from "../../query";
import { storyIdSchema } from "../../schema";
import type { Story, WorldEntry } from "../../types";
import { buildWorldEntry, checkWorldEntry, type WorldEntryDraft } from "../../world";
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
import type { DocumentSnapshot, DocumentStore } from "./store";

/** How many times a save is retried when another save lands first. */
const ATTEMPTS = 3;

/** The documents in the store, filling it from the repository's files the first time. */
async function snapshotOf<T>(store: DocumentStore<T>, seed: () => Promise<{ documents: T[]; bodies: Record<string, string> }>) {
  const current = await store.read();
  if (current) return current;
  const initial = await seed();
  await store.seed(initial.documents, initial.bodies);
  const seeded = await store.read();
  if (!seeded) throw new Error("The database could not be filled with the initial content.");
  return seeded;
}

export interface KvStoriesOptions {
  /** Nations, eras and maps: these stay in the repository's files. */
  world: WorldRepository;
  /** The content to start from when the store is empty (the repository's story files). */
  seed: () => Promise<{ stories: Story[]; bodies: Record<string, string> }>;
  /** Null when cover uploads aren't available in this environment. */
  covers: CoverStore | null;
  clock?: () => Date;
}

/**
 * Stories in a database: saves are live at once (the caller refreshes the
 * cached pages), and every save keeps the version it replaced.
 */
export function createKvStories(store: DocumentStore<Story>, options: KvStoriesOptions) {
  const clock = options.clock ?? (() => new Date());
  const seed = async () => {
    const { stories, bodies } = await options.seed();
    return { documents: stories, bodies };
  };
  const snapshot = (): Promise<DocumentSnapshot<Story>> => snapshotOf(store, seed);

  const stories: StoryRepository = {
    async list(query) {
      const [{ documents }, regions] = await Promise.all([snapshot(), options.world.getRegions()]);
      return applyStoryQuery(documents, regions, query);
    },
    getById: async (id) => (await snapshot()).documents.find((s) => s.id === id) ?? null,
    getBySlug: async (slug) => (await snapshot()).documents.find((s) => s.slug === slug) ?? null,
    async getBody(id) {
      if (!storyIdSchema.safeParse(id).success) return null;
      await snapshot();
      return store.getBody(id);
    },
  };

  async function save(id: string, draft: StoryDraft, body: string, expectedUpdatedAt?: string): Promise<Story> {
    if (!storyIdSchema.safeParse(id).success) throw new StoryNotFoundError(id);

    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const [{ version, documents }, regions, timeline] = await Promise.all([
        snapshot(),
        options.world.getRegions(),
        options.world.getTimeline(),
      ]);
      const existing = documents.find((s) => s.id === id);
      if (expectedUpdatedAt === undefined && existing) throw new StoryValidationError([{ field: "form", message: "This story already exists." }]);
      if (expectedUpdatedAt !== undefined && !existing) throw new StoryNotFoundError(id);
      if (existing && existing.updatedAt !== expectedUpdatedAt) throw new StoryConflictError();

      const story = buildStory({ id, draft, body, now: clock().toISOString(), existing });
      const errors = checkStory(story, { stories: documents, regions, timeline });
      if (errors.length) throw new StoryValidationError(errors);

      const previous = existing ? { savedAt: existing.updatedAt, document: existing, body: (await store.getBody(id)) ?? "" } : undefined;
      const next = existing ? documents.map((s) => (s.id === id ? story : s)) : [...documents, story];
      const text = body.endsWith("\n") ? body : `${body}\n`;
      // Another save landed between our read and our write: read again and redo the checks.
      if (await store.commit(version, { documents: next, id, body: text, previous })) return story;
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
      return (await store.history(id)).map(({ savedAt, document, body }) => ({ savedAt, story: document, body }));
    },
    async restore(id, savedAt, expectedUpdatedAt) {
      const revision = (await history.list(id)).find((r) => r.savedAt === savedAt);
      if (!revision) throw new StoryNotFoundError(id);
      const current = (await snapshot()).documents.find((s) => s.id === id);
      if (!current) throw new StoryNotFoundError(id);
      // Restoring changes the text and details, never who the story belongs to or whether it's published.
      const author = current.authorId ? { id: current.authorId, name: current.authorName ?? "" } : undefined;
      return save(id, { ...draftFromStory(revision.story), status: current.status, author }, revision.body, expectedUpdatedAt);
    },
  };

  return { stories, writer, history };
}

export interface KvWorldOptions {
  world: WorldRepository;
  seed: () => Promise<{ entries: WorldEntry[]; bodies: Record<string, string> }>;
  covers: CoverStore | null;
  clock?: () => Date;
}

/** Characters, locations and the rest of the World, stored the same way as stories. */
export function createKvWorldEntries(store: DocumentStore<WorldEntry>, options: KvWorldOptions) {
  const clock = options.clock ?? (() => new Date());
  const seed = async () => {
    const { entries, bodies } = await options.seed();
    return { documents: entries, bodies };
  };
  const snapshot = (): Promise<DocumentSnapshot<WorldEntry>> => snapshotOf(store, seed);

  const entries: WorldEntryRepository = {
    async list(query) {
      const { documents } = await snapshot();
      const status = query?.status ?? "published";
      return documents
        .filter((entry) => (status === "any" ? true : entry.status === status))
        .filter((entry) => (query?.kind ? entry.kind === query.kind : true))
        .filter((entry) => (query?.regionId ? entry.regionId === query.regionId : true))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    getById: async (id) => (await snapshot()).documents.find((e) => e.id === id) ?? null,
    getBySlug: async (slug) => (await snapshot()).documents.find((e) => e.slug === slug) ?? null,
    async getBody(id) {
      if (!storyIdSchema.safeParse(id).success) return null;
      await snapshot();
      return store.getBody(id);
    },
  };

  async function save(id: string, draft: WorldEntryDraft, body: string, expectedUpdatedAt?: string): Promise<WorldEntry> {
    if (!storyIdSchema.safeParse(id).success) throw new StoryNotFoundError(id);

    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const [{ version, documents }, regions] = await Promise.all([snapshot(), options.world.getRegions()]);
      const existing = documents.find((e) => e.id === id);
      if (expectedUpdatedAt === undefined && existing) throw new StoryValidationError([{ field: "form", message: "This entry already exists." }]);
      if (expectedUpdatedAt !== undefined && !existing) throw new StoryNotFoundError(id);
      if (existing && existing.updatedAt !== expectedUpdatedAt) throw new StoryConflictError();

      const entry = buildWorldEntry({ id, draft, now: clock().toISOString(), existing });
      const errors = checkWorldEntry(entry, { entries: documents, regions });
      if (errors.length) throw new StoryValidationError(errors);

      const previous = existing ? { savedAt: existing.updatedAt, document: existing, body: (await store.getBody(id)) ?? "" } : undefined;
      const next = existing ? documents.map((e) => (e.id === id ? entry : e)) : [...documents, entry];
      const text = body.endsWith("\n") ? body : `${body}\n`;
      if (await store.commit(version, { documents: next, id, body: text, previous })) return entry;
    }
    throw new StoryConflictError();
  }

  const writer: WorldEntryWriter = {
    create: (id, draft, body) => save(id, draft, body),
    update: (id, draft, body, expectedUpdatedAt) => save(id, draft, body, expectedUpdatedAt),
    async saveImage(entryId, image) {
      if (!storyIdSchema.safeParse(entryId).success) throw new StoryNotFoundError(entryId);
      if (!options.covers) throw new CoversUnavailableError();
      return options.covers.save(entryId, image);
    },
  };

  return { entries, writer };
}
