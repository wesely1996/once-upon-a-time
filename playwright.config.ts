import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

/**
 * End-to-end tests run against a production build, so they exercise the real
 * prerendered/streamed output rather than dev-mode rendering. The server reads
 * a fresh copy of the content (scripts/e2e-content.mjs), so writer tests can
 * create and edit stories freely. Stories are served as in production, from the
 * database backend (here its in-memory stand-in, filled from that copy).
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // One `next start` process serves every worker; more than a few overload it.
  workers: process.env.CI ? 2 : 3,
  forbidOnly: Boolean(process.env.CI),
  // One retry everywhere: a one-off stall (seen only on Windows, where antivirus scans
  // Next's files as it regenerates pages) is reported as "flaky", not hidden; a real
  // bug fails twice and still fails the run.
  retries: 1,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    // Warm the server before the parallel suites hit it.
    { name: "warmup", testMatch: /warmup\.setup\.ts/ },
    // Read-only suites first; they assume the seed content.
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], colorScheme: "light" },
      testIgnore: /accounts|writer|premium|approval|profiles|warmup/,
      dependencies: ["warmup"],
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], colorScheme: "light" },
      testIgnore: /accounts|writer|premium|approval|profiles|warmup/,
      dependencies: ["warmup"],
    },
    // Then the suites that sign in and change content.
    {
      name: "accounts",
      use: { ...devices["Desktop Chrome"], colorScheme: "light" },
      testMatch: /(accounts|writer|premium|approval|profiles)\.spec\.ts/,
      dependencies: ["desktop", "mobile"],
    },
  ],
  webServer: {
    // Always rebuild: `next start` saves regenerated pages into .next, so a
    // reused build would still hold stories written by an earlier run.
    command: `node scripts/e2e-content.mjs && npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    // Always a fresh server, so every run starts from fresh content.
    reuseExistingServer: false,
    timeout: 240_000,
    env: {
      CONTENT_ROOT: path.resolve(".e2e-content"),
      AUTH_SECRET: "e2e-only-secret-that-is-at-least-32-characters",
      AUTH_ALLOW_DEV_WRITER: "1",
      DEMO_MEMBERSHIP: "1",
      // Never touch real services from tests, even if .env.local configures them.
      // (Next.js doesn't override variables that are already set, even to "".)
      KV_REST_API_URL: "",
      KV_REST_API_TOKEN: "",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      AUTH_GITHUB_ID: "",
      AUTH_GITHUB_SECRET: "",
      // The production path (stories in the database), with the in-memory stand-in for Upstash,
      // filled from the throwaway content copy.
      CONTENT_BACKEND: "redis",
      BLOB_READ_WRITE_TOKEN: "",
    },
  },
});
