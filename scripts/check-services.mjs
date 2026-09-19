// Checks the services the app signs in and stores accounts with, using the same
// env files Next.js loads (.env.local etc.). Never prints secret values.
//
//   npm run check:services
import nextEnv from "@next/env";
import { Redis } from "@upstash/redis";

nextEnv.loadEnvConfig(process.cwd());
const env = process.env;
let failed = false;
const ok = (msg) => console.log(`✓ ${msg}`);
const warn = (msg) => console.log(`▲ ${msg}`);
const fail = (msg) => {
  failed = true;
  console.log(`✖ ${msg}`);
};

console.log("Sign-in");
if (!env.AUTH_SECRET) fail("AUTH_SECRET is missing. Sign-in won't work.");
else if (env.AUTH_SECRET.length < 32) fail("AUTH_SECRET is shorter than 32 characters.");
else ok("AUTH_SECRET is set.");

const github = Boolean(env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET);
if (env.AUTH_GITHUB_ID && !env.AUTH_GITHUB_SECRET) fail("AUTH_GITHUB_ID is set but AUTH_GITHUB_SECRET is missing.");
if (!env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET) fail("AUTH_GITHUB_SECRET is set but AUTH_GITHUB_ID is missing.");
const logins = (env.WRITER_GITHUB_LOGINS ?? "").split(",").map((l) => l.trim()).filter(Boolean);

if (env.AUTH_ALLOW_DEV_WRITER === "1") {
  ok('"Sign in as a writer" uses the local test writer (AUTH_ALLOW_DEV_WRITER=1).');
  if (github) warn("GitHub sign-in is configured but not used while the test writer is on. Remove AUTH_ALLOW_DEV_WRITER to try GitHub.");
} else if (github) {
  ok("GitHub sign-in is configured.");
  if (logins.length) ok(`Writers: ${logins.join(", ")}`);
  else fail("WRITER_GITHUB_LOGINS is empty, so nobody can sign in as a writer.");
} else {
  warn('No writer sign-in configured: "Sign in as a writer" will be unavailable.');
}

console.log("\nAccounts store (Upstash Redis)");
const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
if (!url || !token) {
  warn("Not configured: accounts and reading settings are kept in memory and reset when the server restarts.");
} else {
  try {
    const redis = new Redis({ url, token });
    const key = `healthcheck:${Date.now()}`;
    await redis.set(key, "ok", { ex: 60 });
    const value = await redis.get(key);
    await redis.del(key);
    if (value !== "ok") throw new Error("wrote a value but read back something else");
    ok(`Connected to ${new URL(url).host} (write, read and delete all worked).`);
  } catch (error) {
    fail(`Couldn't use the database: ${error instanceof Error ? error.message : error}. Check the URL and token.`);
  }
}

console.log("\nStories (content backend)");
if (env.CONTENT_BACKEND !== "redis") {
  ok("Local files: stories are read from and saved to data/ and content/. (On Vercel, set CONTENT_BACKEND=redis.)");
} else if (!url || !token) {
  warn("CONTENT_BACKEND=redis without a database: stories are kept in memory, filled from the files, and reset on restart.");
} else {
  ok(`Stories are saved in the database at ${new URL(url).host}: live at once, with earlier versions kept.`);
}
if (env.BLOB_READ_WRITE_TOKEN) ok("Cover images are stored in Vercel Blob.");
else if (env.CONTENT_BACKEND === "redis") warn("No Vercel Blob store: cover images are saved to public/covers (local only).");

process.exit(failed ? 1 : 0);
