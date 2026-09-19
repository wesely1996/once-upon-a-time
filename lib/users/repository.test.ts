import type { Redis } from "@upstash/redis";
import { describe, expect, it } from "vitest";
import { defaultReaderSettings } from "@/lib/reader-settings/schema";
import { createMemoryUserRepository, createRedisUserRepository } from "./repository";
import type { User, UserRepository } from "./types";

/** Minimal stand-in for the Upstash client, serialising like the real one: text is sent as is, other values as JSON, and replies are parsed as JSON when they can be. */
function fakeRedis(): Redis {
  const data = new Map<string, string>();
  const sets = new Map<string, Set<string>>();
  const parse = (raw: string) => {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  };
  const get = (key: string) => (data.has(key) ? parse(data.get(key)!) : null);
  return {
    get: async (key: string) => get(key),
    mget: async (...keys: string[]) => keys.map(get),
    set: async (key: string, value: unknown) => {
      data.set(key, typeof value === "string" ? value : JSON.stringify(value));
      return "OK";
    },
    sadd: async (key: string, member: string) => {
      sets.set(key, (sets.get(key) ?? new Set()).add(member));
      return 1;
    },
    smembers: async (key: string) => [...(sets.get(key) ?? [])],
    srem: async (key: string, member: string) => Number(sets.get(key)?.delete(member) ?? false),
  } as unknown as Redis;
}

const user: User = { id: "demo-reader", email: "reader@demo.local", name: "Guest reader", role: "reader", createdAt: "2026-09-18T00:00:00.000Z" };

describe.each<[string, () => UserRepository]>([
  ["memory", () => createMemoryUserRepository({ users: new Map(), settings: new Map() })],
  ["redis", () => createRedisUserRepository(fakeRedis())],
])("%s user repository", (_, create) => {
  it("stores and reads users", async () => {
    const repo = create();
    expect(await repo.getById(user.id)).toBeNull();
    await repo.upsert(user);
    expect(await repo.getById(user.id)).toEqual(user);
    await repo.upsert({ ...user, name: "Renamed" });
    expect((await repo.getById(user.id))?.name).toBe("Renamed");
  });

  it("lists the accounts that asked to write, and only those", async () => {
    const repo = create();
    expect(await repo.listWriterAccounts()).toEqual([]);
    const applicant: User = { ...user, id: "google:1", writer: { status: "pending", requestedAt: "2026-09-19T10:00:00.000Z" } };
    await repo.upsert(user);
    await repo.upsert(applicant);
    await repo.upsert({ ...applicant, writer: { ...applicant.writer!, status: "approved" } });

    const listed = await repo.listWriterAccounts();
    expect(listed.map((u) => [u.id, u.writer?.status])).toEqual([["google:1", "approved"]]);
  });

  it("stores the writer invite secret as text", async () => {
    const repo = create();
    expect(await repo.getWriterInvite()).toBeNull();
    await repo.setWriterInvite("12345");
    expect(await repo.getWriterInvite()).toBe("12345");
  });

  it("stores reader settings per user, sanitising them", async () => {
    const repo = create();
    expect(await repo.getReaderSettings(user.id)).toBeNull();
    await repo.saveReaderSettings(user.id, { ...defaultReaderSettings, theme: "night", fontSize: 99 as never });
    expect(await repo.getReaderSettings(user.id)).toEqual({ ...defaultReaderSettings, theme: "night" });
    expect(await repo.getReaderSettings("someone-else")).toBeNull();
  });
});
