import type { Redis } from "@upstash/redis";
import { sanitizeReaderSettings } from "@/lib/reader-settings/dom";
import type { ReaderSettings } from "@/lib/reader-settings/schema";
import type { User, UserRepository } from "./types";

const keys = {
  user: (id: string) => `user:${id}`,
  /** Ids of accounts with a writer request, so the admin can list them. */
  writerAccounts: "writer-accounts",
  readerSettings: (userId: string) => `reader-settings:${userId}`,
};

/** Upstash Redis (Vercel Marketplace). Values are JSON; the client (de)serialises them. */
export function createRedisUserRepository(redis: Redis): UserRepository {
  return {
    async getById(id) {
      return (await redis.get<User>(keys.user(id))) ?? null;
    },
    async upsert(user) {
      await redis.set(keys.user(user.id), user);
      if (user.writer) await redis.sadd(keys.writerAccounts, user.id);
      else await redis.srem(keys.writerAccounts, user.id);
      return user;
    },
    async listWriterAccounts() {
      const ids = await redis.smembers(keys.writerAccounts);
      if (ids.length === 0) return [];
      const users = await redis.mget<(User | null)[]>(...ids.map(keys.user));
      return users.filter((u): u is User => Boolean(u?.writer));
    },
    async getReaderSettings(userId) {
      const raw = await redis.get<unknown>(keys.readerSettings(userId));
      return raw ? sanitizeReaderSettings(raw) : null;
    },
    async saveReaderSettings(userId, settings) {
      await redis.set(keys.readerSettings(userId), sanitizeReaderSettings(settings));
    },
  };
}

/**
 * In-process store for local development without Upstash. Lives on globalThis
 * so it survives hot reloads; lost on restart, which is fine for a dev fallback.
 */
export function createMemoryUserRepository(
  store: { users: Map<string, User>; settings: Map<string, ReaderSettings> } = memoryStore(),
): UserRepository {
  return {
    async getById(id) {
      return store.users.get(id) ?? null;
    },
    async upsert(user) {
      store.users.set(user.id, user);
      return user;
    },
    async listWriterAccounts() {
      return [...store.users.values()].filter((u) => u.writer);
    },
    async getReaderSettings(userId) {
      return store.settings.get(userId) ?? null;
    },
    async saveReaderSettings(userId, settings) {
      store.settings.set(userId, sanitizeReaderSettings(settings));
    },
  };
}

function memoryStore() {
  const g = globalThis as typeof globalThis & {
    __vermuntUsers?: { users: Map<string, User>; settings: Map<string, ReaderSettings> };
  };
  return (g.__vermuntUsers ??= { users: new Map(), settings: new Map() });
}
