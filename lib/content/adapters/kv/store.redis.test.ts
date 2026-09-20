import { Redis } from "@upstash/redis";
import { afterAll, describe, expect, it } from "vitest";
import { makeStory, testId } from "../../test-fixtures";
import { storySchema } from "../../schema";
import { createRedisDocumentStore, HISTORY_LIMIT } from "./store";

/**
 * Runs the Lua scripts against a real Upstash database, under a throwaway key
 * prefix that is deleted afterwards. Opt-in, with a development database:
 *   CONTENT_REDIS_TEST=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run store.redis
 */
const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const enabled = process.env.CONTENT_REDIS_TEST === "1" && Boolean(url && token);

describe.skipIf(!enabled)("Redis content store (Upstash)", () => {
  const redis = new Redis({ url: url!, token: token! });
  const prefix = `test-content-${Date.now().toString(36)}:`;
  const store = createRedisDocumentStore(redis, storySchema, prefix);
  const a = makeStory({ id: testId(1), slug: "a" });
  const b = makeStory({ id: testId(2), slug: "b" });

  afterAll(async () => {
    const keys = await redis.keys(`${prefix}*`);
    if (keys.length) await redis.del(...keys);
  });

  it("seeds once, then reads back exactly what was stored", async () => {
    expect(await store.read()).toBeNull();
    // Bodies that look like JSON must come back as text.
    await store.seed([a, b], { [a.id]: "42", [b.id]: '{"not":"an object"}\n' });
    await store.seed([], {});

    expect(await store.read()).toEqual({ version: 1, documents: [a, b] });
    expect(await store.getBody(a.id)).toBe("42");
    expect(await store.getBody(b.id)).toBe('{"not":"an object"}\n');
  });

  it("seeds even when an old key layout left a version counter behind", async () => {
    const stale = createRedisDocumentStore(redis, storySchema, `${prefix}stale:`);
    await redis.set(`${prefix}stale:version`, "7");

    expect(await stale.read()).toBeNull();
    await stale.seed([a], { [a.id]: "body" });
    expect(await stale.read()).toEqual({ version: 1, documents: [a] });
  });

  it("commits only at the expected version, keeping history newest first", async () => {
    const edited = { ...a, title: "Edited" };
    const previous = { savedAt: a.updatedAt, document: a, body: "42" };

    expect(await store.commit(0, { documents: [edited, b], id: a.id, body: "new", previous })).toBe(false);
    expect(await store.commit(1, { documents: [edited, b], id: a.id, body: "new", previous })).toBe(true);
    expect(await store.commit(1, { documents: [a, b], id: a.id, body: "stale" })).toBe(false);

    expect(await store.read()).toEqual({ version: 2, documents: [edited, b] });
    expect(await store.getBody(a.id)).toBe("new");
    expect(await store.history(a.id)).toEqual([previous]);
  });

  it(`trims history to ${HISTORY_LIMIT} entries`, async () => {
    let version = (await store.read())!.version;
    for (let i = 0; i < HISTORY_LIMIT + 2; i++) {
      const previous = { savedAt: `2026-09-19T12:${String(i).padStart(2, "0")}:00.000Z`, document: b, body: `v${i}` };
      expect(await store.commit(version++, { documents: [a, b], id: b.id, body: `v${i + 1}`, previous })).toBe(true);
    }
    const history = await store.history(b.id);
    expect(history).toHaveLength(HISTORY_LIMIT);
    expect(history[0].body).toBe(`v${HISTORY_LIMIT + 1}`);
  });
});
