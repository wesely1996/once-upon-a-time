import "server-only";
import { getKv } from "@/lib/kv";
import { createMemoryUserRepository, createRedisUserRepository } from "./repository";
import type { UserRepository } from "./types";

let repository: UserRepository | undefined;
let warned = false;

/** Redis when Upstash is configured, otherwise the in-memory development store. */
export function getUserRepository(): UserRepository {
  if (repository) return repository;
  const kv = getKv();
  if (kv) {
    repository = createRedisUserRepository(kv);
  } else {
    if (process.env.VERCEL_ENV === "production") {
      throw new Error("Upstash Redis is not configured (KV_REST_API_URL / KV_REST_API_TOKEN).");
    }
    if (!warned) {
      console.warn("[users] Upstash Redis not configured; using an in-memory user store (development only).");
      warned = true;
    }
    repository = createMemoryUserRepository();
  }
  return repository;
}

export type * from "./types";
