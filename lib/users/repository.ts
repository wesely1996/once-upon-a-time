import type { Redis } from "@upstash/redis";
import { sanitizeReaderSettings } from "@/lib/reader-settings/dom";
import type { ReaderSettings } from "@/lib/reader-settings/schema";
import type { User, UserRepository } from "./types";

const keys = {
  user: (id: string) => `user:${id}`,
  /** Ids of accounts with a writer request, so the admin can list them. */
  writerAccounts: "writer-accounts",
  writerInvite: "writer-invite",
  alias: (alias: string) => `alias:${alias}`,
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
    async getByAlias(alias) {
      const id = await redis.get<unknown>(keys.alias(alias));
      return typeof id === "string" ? ((await redis.get<User>(keys.user(id))) ?? null) : null;
    },
    async claimAlias(alias, userId) {
      // Stored as JSON text, like every other value the client reads back as a string.
      const taken = await redis.set(keys.alias(alias), JSON.stringify(userId), { nx: true });
      if (taken === "OK") return true;
      return (await redis.get<unknown>(keys.alias(alias))) === userId;
    },
    async releaseAlias(alias) {
      await redis.del(keys.alias(alias));
    },
    async getWriterInvite() {
      const token = await redis.get<unknown>(keys.writerInvite);
      return typeof token === "string" ? token : null;
    },
    async setWriterInvite(token) {
      // Stored as JSON text so the client reads it back as a string, whatever it looks like.
      await redis.set(keys.writerInvite, JSON.stringify(token));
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
  store: MemoryStore = memoryStore(),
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
    async getByAlias(alias) {
      const id = store.aliases?.get(alias);
      return id ? (store.users.get(id) ?? null) : null;
    },
    async claimAlias(alias, userId) {
      store.aliases ??= new Map();
      const holder = store.aliases.get(alias);
      if (holder && holder !== userId) return false;
      store.aliases.set(alias, userId);
      return true;
    },
    async releaseAlias(alias) {
      store.aliases?.delete(alias);
    },
    async getWriterInvite() {
      return store.invite ?? null;
    },
    async setWriterInvite(token) {
      store.invite = token;
    },
    async getReaderSettings(userId) {
      return store.settings.get(userId) ?? null;
    },
    async saveReaderSettings(userId, settings) {
      store.settings.set(userId, sanitizeReaderSettings(settings));
    },
  };
}

type MemoryStore = { users: Map<string, User>; settings: Map<string, ReaderSettings>; invite?: string; aliases?: Map<string, string> };

function memoryStore() {
  const g = globalThis as typeof globalThis & { __vermuntUsers?: MemoryStore };
  return (g.__vermuntUsers ??= { users: new Map(), settings: new Map() });
}
