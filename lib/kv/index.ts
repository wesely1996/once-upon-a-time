import "server-only";
import { Redis } from "@upstash/redis";

/**
 * Upstash Redis (provisioned through the Vercel Marketplace). Holds runtime,
 * per-user state that can't live in git: accounts, reader settings, and later
 * subscriptions. Returns null when unconfigured so local dev works without it.
 *
 * The Vercel integration injects KV_REST_API_*; a direct Upstash setup uses
 * UPSTASH_REDIS_REST_*. Either works.
 */
let client: Redis | null | undefined;

export function getKv(): Redis | null {
  if (client !== undefined) return client;

  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  client = url && token ? new Redis({ url, token }) : null;
  return client;
}

/** Namespaced keys so the store can be shared with other data later. */
export const kvKeys = {
  user: (id: string) => `user:${id}`,
  userByEmail: (email: string) => `user-email:${email.toLowerCase()}`,
  readerSettings: (userId: string) => `reader-settings:${userId}`,
} as const;
