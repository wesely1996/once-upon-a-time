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

console.log("\nPublishing (content backend)");
if (env.CONTENT_BACKEND !== "github") {
  ok("Local files: saves from the writer's desk are live at once. (On Vercel, set CONTENT_BACKEND=github.)");
} else if (!env.GITHUB_CONTENT_TOKEN || !env.GITHUB_CONTENT_REPO) {
  fail("CONTENT_BACKEND=github needs GITHUB_CONTENT_TOKEN and GITHUB_CONTENT_REPO.");
} else {
  const repo = env.GITHUB_CONTENT_REPO;
  const base = env.GITHUB_CONTENT_BASE || "main";
  const api = (path, init = {}) =>
    fetch(`https://api.github.com/repos/${repo}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${env.GITHUB_CONTENT_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "once-upon-a-time",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
    });
  try {
    const ref = await api(`/git/ref/heads/${base}`);
    if (!ref.ok) throw new Error(`can't read branch "${base}" (HTTP ${ref.status}); check the repository name and the token's Contents permission`);
    // Creating a blob proves write access without touching any branch; unreferenced blobs are discarded.
    const blob = await api("/git/blobs", { method: "POST", body: JSON.stringify({ content: "healthcheck", encoding: "utf-8" }) });
    if (!blob.ok) throw new Error(`the token can read but not write (HTTP ${blob.status}); give it Contents: Read and write`);
    const pulls = await api("/pulls?state=open&per_page=1");
    if (!pulls.ok) throw new Error(`the token can't see pull requests (HTTP ${pulls.status}); give it Pull requests: Read and write`);
    ok(`GitHub publishing to ${repo} (${base} via ${env.GITHUB_CONTENT_BRANCH || "content/desk"}): read, write and pull requests all work.`);
  } catch (error) {
    fail(`GitHub publishing: ${error instanceof Error ? error.message : error}.`);
  }
}

process.exit(failed ? 1 : 0);
