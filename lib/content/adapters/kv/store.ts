import type { Redis } from "@upstash/redis";
import { z } from "zod";

/** How many earlier versions of each document are kept. */
export const HISTORY_LIMIT = 20;

export interface DocumentSnapshot<T> {
  /** Goes up by one with every save; a save only lands if it hasn't moved. */
  version: number;
  documents: T[];
}

/** A document as it was before a later save replaced it. */
export interface StoredRevision<T> {
  /** When this version was saved (its updatedAt). */
  savedAt: string;
  document: T;
  body: string;
}

export interface StoredChange<T> {
  /** The whole index after the change. */
  documents: T[];
  id: string;
  body: string;
  /** The version being replaced, kept in the document's history. */
  previous?: StoredRevision<T>;
}

/**
 * Storage for one kind of document (stories, world entries) in a key-value
 * database. Every value is JSON; a save writes the index, the body and the
 * history entry together, or not at all.
 */
export interface DocumentStore<T> {
  /** Null until the store has been seeded. */
  read(): Promise<DocumentSnapshot<T> | null>;
  getBody(id: string): Promise<string | null>;
  /** Newest first. */
  history(id: string): Promise<StoredRevision<T>[]>;
  /** Stores the initial documents, unless some are already stored. */
  seed(documents: T[], bodies: Record<string, string>): Promise<void>;
  /** Applies the change if the store is still at `version`; returns false if it moved. */
  commit(version: number, change: StoredChange<T>): Promise<boolean>;
}

export function documentKeys(prefix: string) {
  return {
    version: `${prefix}version`,
    index: `${prefix}index`,
    body: (id: string) => `${prefix}body:${id}`,
    history: (id: string) => `${prefix}history:${id}`,
  };
}

// KEYS: version, index, body 1..n   ARGV: index JSON, body 1..n JSON
// The index is what tells us this kind of document has been stored: a version
// counter on its own (left by an earlier key layout) must not block seeding.
const SEED = `
if redis.call('EXISTS', KEYS[2]) == 1 then return 0 end
redis.call('SET', KEYS[2], ARGV[1])
for i = 3, #KEYS do redis.call('SET', KEYS[i], ARGV[i - 1]) end
redis.call('SET', KEYS[1], '1')
return 1
`;

// KEYS: version, index, body, history   ARGV: expected version, index JSON, body JSON, revision JSON or "", history limit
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
export function createRedisDocumentStore<T>(redis: Redis, schema: z.ZodType<T>, prefix: string): DocumentStore<T> {
  const keys = documentKeys(prefix);
  const indexSchema = z.array(schema);
  const revisionSchema = z.object({ savedAt: z.string(), document: schema, body: z.string() });

  return {
    async read() {
      const [version, index] = await redis.mget<[unknown, unknown]>(keys.version, keys.index);
      if (version === null || index === null) return null;
      return { version: Number(version), documents: indexSchema.parse(index) };
    },
    async getBody(id) {
      const body = await redis.get<unknown>(keys.body(id));
      return typeof body === "string" ? body : null;
    },
    async history(id) {
      const stored = await redis.lrange<unknown>(keys.history(id), 0, -1);
      // Drop entries that no longer match the schema instead of failing.
      return stored.flatMap((entry) => {
        const parsed = revisionSchema.safeParse(entry);
        return parsed.success ? [parsed.data] : [];
      });
    },
    async seed(documents, bodies) {
      const ids = Object.keys(bodies);
      await redis.eval(
        SEED,
        [keys.version, keys.index, ...ids.map(keys.body)],
        [JSON.stringify(documents), ...ids.map((id) => JSON.stringify(bodies[id]))],
      );
    },
    async commit(version, change) {
      const applied = await redis.eval(
        COMMIT,
        [keys.version, keys.index, keys.body(change.id), keys.history(change.id)],
        [
          String(version),
          JSON.stringify(change.documents),
          JSON.stringify(change.body),
          change.previous ? JSON.stringify(change.previous) : "",
          String(HISTORY_LIMIT),
        ],
      );
      return Number(applied) === 1;
    },
  };
}

type MemoryData<T> = { version: number; documents: T[]; bodies: Map<string, string>; history: Map<string, StoredRevision<T>[]> } | null;
export type MemoryCell<T> = { data: MemoryData<T> };

/**
 * In-process store with the same behaviour, for tests and for running the
 * database backend without Upstash (local development, end-to-end tests).
 * Values are copied in and out, as a real database would.
 */
export function createMemoryDocumentStore<T>(cell: MemoryCell<T> = { data: null }): DocumentStore<T> {
  const copy = <V>(value: V): V => structuredClone(value);
  return {
    async read() {
      return cell.data ? { version: cell.data.version, documents: copy(cell.data.documents) } : null;
    },
    async getBody(id) {
      return cell.data?.bodies.get(id) ?? null;
    },
    async history(id) {
      return copy(cell.data?.history.get(id) ?? []);
    },
    async seed(documents, bodies) {
      if (cell.data) return;
      cell.data = { version: 1, documents: copy(documents), bodies: new Map(Object.entries(bodies)), history: new Map() };
    },
    async commit(version, change) {
      const data = cell.data;
      if (!data || data.version !== version) return false;
      data.documents = copy(change.documents);
      data.bodies.set(change.id, change.body);
      if (change.previous) {
        data.history.set(change.id, [copy(change.previous), ...(data.history.get(change.id) ?? [])].slice(0, HISTORY_LIMIT));
      }
      data.version += 1;
      return true;
    },
  };
}
