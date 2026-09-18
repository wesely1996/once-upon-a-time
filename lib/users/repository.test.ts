import type { Redis } from "@upstash/redis";
import { describe, expect, it } from "vitest";
import { defaultReaderSettings } from "@/lib/reader-settings/schema";
import { createMemoryUserRepository, createRedisUserRepository } from "./repository";
import type { User, UserRepository } from "./types";

/** Minimal stand-in for the Upstash client: JSON round-trip like the real one. */
function fakeRedis(): Redis {
  const data = new Map<string, string>();
  return {
    get: async (key: string) => (data.has(key) ? JSON.parse(data.get(key)!) : null),
    set: async (key: string, value: unknown) => {
      data.set(key, JSON.stringify(value));
      return "OK";
    },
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

  it("stores reader settings per user, sanitising them", async () => {
    const repo = create();
    expect(await repo.getReaderSettings(user.id)).toBeNull();
    await repo.saveReaderSettings(user.id, { ...defaultReaderSettings, theme: "night", fontSize: 99 as never });
    expect(await repo.getReaderSettings(user.id)).toEqual({ ...defaultReaderSettings, theme: "night" });
    expect(await repo.getReaderSettings("someone-else")).toBeNull();
  });
});
