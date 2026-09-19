import type { Redis } from "@upstash/redis";
import { z } from "zod";
import type { StoryRevision } from "../../repository";
import { storiesFileSchema, storySchema } from "../../schema";
import type { Story } from "../../types";

/** How many earlier versions of each story are kept. */
export const HISTORY_LIMIT = 20;

export interface ContentSnapshot {
  /** Goes up by one with every save; a save only lands if it hasn't moved. */
  version: number;
  stories: Story[];
}

export interface StoredChange {
  /** The whole story index after the change. */
  stories: Story[];
  id: string;
  body: string;
  /** The version being replaced, kept in the story's history. */
  previous?: StoryRevision;
}

/**
 * Storage for stories in a key-value database. Every value is JSON; a save
 * writes the index, the body and the history entry together, or not at all.
 */
export interface ContentStore {
  /** Null until the store has been seeded. */
  read(): Promise<ContentSnapshot | null>;
  getBody(id: string): Promise<string | null>;
  /** Newest first. */
  history(id: string): Promise<StoryRevision[]>;
  /** Stores the initial content, unless content is already stored. */
  seed(stories: Story[], bodies: Record<string, string>): Promise<void>;
  /** Applies the change if the store is still at `version`; returns false if it moved. */
  commit(version: number, change: StoredChange): Promise<boolean>;
}

const revisionSchema = z.object({ savedAt: z.string(), story: storySchema, body: z.string() });

/** Drops history entries that no longer match the story schema instead of failing. */
function parseRevisions(raw: unknown[]): StoryRevision[] {
  return raw.flatMap((entry) => {
    const parsed = revisionSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}

export function contentKeys(prefix = "content:") {
  return {
    version: `${prefix}version`,
    stories: `${prefix}stories`,
    body: (id: string) => `${prefix}body:${id}`,
    history: (id: string) => `${prefix}history:${id}`,
  };
}

// KEYS: version, stories, body 1..n   ARGV: stories JSON, body 1..n JSON
const SEED = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
redis.call('SET', KEYS[2], ARGV[1])
for i = 3, #KEYS do redis.call('SET', KEYS[i], ARGV[i - 1]) end
redis.call('SET', KEYS[1], '1')
return 1
`;

// KEYS: version, stories, body, history   ARGV: expected version, stories JSON, body JSON, revision JSON or "", history limit
const COMMIT = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[2], ARGV[2])
redis.call('SET', KEYS[3], ARGV[3])
if ARGV[4] ~= '' then
  redis.call('LPUSH', KEYS[4], ARGV[4])
  redis.call('LTRIM', KEYS[4], 0, tonumber(ARGV[5]) - 1)
end
redis.call('INCR', KEYS[1])
return 1
`;

/**
 * Upstash Redis. Saves run as one Lua script, which Redis executes atomically.
 * Values are stored as JSON text; the client parses them back when reading.
 */
export function createRedisContentStore(redis: Redis, prefix?: string): ContentStore {
  const keys = contentKeys(prefix);
  return {
    async read() {
      const [version, stories] = await redis.mget<[unknown, unknown]>(keys.version, keys.stories);
      if (version === null || stories === null) return null;
      return { version: Number(version), stories: storiesFileSchema.parse(stories) };
    },
    async getBody(id) {
      const body = await redis.get<unknown>(keys.body(id));
      return typeof body === "string" ? body : null;
    },
    async history(id) {
      return parseRevisions(await redis.lrange<unknown>(keys.history(id), 0, -1));
    },
    async seed(stories, bodies) {
      const ids = Object.keys(bodies);
      await redis.eval(
        SEED,
        [keys.version, keys.stories, ...ids.map(keys.body)],
        [JSON.stringify(stories), ...ids.map((id) => JSON.stringify(bodies[id]))],
      );
    },
    async commit(version, change) {
      const applied = await redis.eval(
        COMMIT,
        [keys.version, keys.stories, keys.body(change.id), keys.history(change.id)],
        [
          String(version),
          JSON.stringify(change.stories),
          JSON.stringify(change.body),
          change.previous ? JSON.stringify(change.previous) : "",
          String(HISTORY_LIMIT),
        ],
      );
      return Number(applied) === 1;
    },
  };
}

type MemoryData = { version: number; stories: Story[]; bodies: Map<string, string>; history: Map<string, StoryRevision[]> } | null;

/**
 * In-process store with the same behaviour, for tests and for running the
 * database backend without Upstash (local development, end-to-end tests).
 * Values are copied in and out, as a real database would.
 */
export function createMemoryContentStore(cell: { data: MemoryData } = { data: null }): ContentStore {
  const copy = <T>(value: T): T => structuredClone(value);
  return {
    async read() {
      return cell.data ? { version: cell.data.version, stories: copy(cell.data.stories) } : null;
    },
    async getBody(id) {
      return cell.data?.bodies.get(id) ?? null;
    },
    async history(id) {
      return copy(cell.data?.history.get(id) ?? []);
    },
    async seed(stories, bodies) {
      if (cell.data) return;
      cell.data = { version: 1, stories: copy(stories), bodies: new Map(Object.entries(bodies)), history: new Map() };
    },
    async commit(version, change) {
      const data = cell.data;
      if (!data || data.version !== version) return false;
      data.stories = copy(change.stories);
      data.bodies.set(change.id, change.body);
      if (change.previous) {
        data.history.set(change.id, [copy(change.previous), ...(data.history.get(change.id) ?? [])].slice(0, HISTORY_LIMIT));
      }
      data.version += 1;
      return true;
    },
  };
}
