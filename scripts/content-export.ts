/**
 * Copies the stories from the live database back into the repository's files
 * (data/stories.json and content/stories/*.mdx): a readable backup, and the
 * starting content for a fresh database. Review the diff and commit it through
 * a pull request.
 *
 *   vercel env run -e production -- npm run content:export
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { createRedisDocumentStore } from "../lib/content/adapters/kv/store";
import { storyIdSchema, storySchema } from "../lib/content/schema";

const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
if (!url || !token) {
  console.error("No database configured. Run it with the live site's settings:\n  vercel env run -e production -- npm run content:export");
  process.exit(1);
}

const store = createRedisDocumentStore(new Redis({ url, token }), storySchema, "content:");
const snapshot = await store.read();
if (!snapshot) {
  console.error(`The database at ${new URL(url).host} holds no stories yet (it fills itself on the site's first visit).`);
  process.exit(1);
}

const root = process.cwd();
const bodiesDir = path.join(root, "content", "stories");
mkdirSync(bodiesDir, { recursive: true });
for (const story of snapshot.documents) {
  if (!storyIdSchema.safeParse(story.id).success) throw new Error(`Invalid story id ${story.id}`);
  const body = await store.getBody(story.id);
  if (body === null) throw new Error(`Story ${story.id} has no text in the database.`);
  writeFileSync(path.join(bodiesDir, `${story.id}.mdx`), body.endsWith("\n") ? body : `${body}\n`);
}
writeFileSync(path.join(root, "data", "stories.json"), `${JSON.stringify(snapshot.documents, null, 2)}\n`);

console.log(`Exported ${snapshot.documents.length} stories from ${new URL(url).host} (database version ${snapshot.version}).`);
console.log("Check them with `npm run validate:content`, then commit through a pull request.");
