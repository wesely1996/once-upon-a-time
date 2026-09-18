import "server-only";
import { createFsRepositories } from "./adapters/fs";
import { createFsStoryWriter } from "./adapters/fs/writer";
import { createGitHubClient } from "./adapters/github/client";
import { createGitHubRepositories, createGitHubStoryWriter, findPendingPublication, type GitHubContentOptions } from "./adapters/github";
import type { Repositories, StoryWriter } from "./repository";

export class WriterUnavailableError extends Error {}

/**
 * Where the writer's desk reads and writes.
 * - "fs" (default): local files; saves are live immediately. Development/self-hosting.
 * - "github": the content repository. Saves become commits on a desk branch and
 *   go live after the "Publish content" workflow merges them and Vercel deploys.
 */
export type ContentBackend = "fs" | "github";

export function contentBackend(): ContentBackend {
  return process.env.CONTENT_BACKEND === "github" ? "github" : "fs";
}

function github() {
  const token = process.env.GITHUB_CONTENT_TOKEN;
  const repo = process.env.GITHUB_CONTENT_REPO;
  if (!token || !repo) {
    throw new WriterUnavailableError("Publishing isn't set up: GITHUB_CONTENT_TOKEN and GITHUB_CONTENT_REPO are missing.");
  }
  const options: GitHubContentOptions = {
    base: process.env.GITHUB_CONTENT_BASE || "main",
    desk: process.env.GITHUB_CONTENT_BRANCH || "content/desk",
  };
  return { client: createGitHubClient({ token, repo }), options };
}

/** The story writer for this environment. */
export function getStoryWriter(): StoryWriter {
  if (contentBackend() === "github") {
    const { client, options } = github();
    return createGitHubStoryWriter(client, options);
  }
  if (process.env.VERCEL) {
    // Vercel's filesystem is read-only: local-file saves would vanish.
    throw new WriterUnavailableError("Saving isn't available on this deployment. Set CONTENT_BACKEND=github to publish through GitHub.");
  }
  return createFsStoryWriter();
}

/**
 * What the writer's desk reads: the newest content, including saves that
 * aren't deployed yet. Uncached on purpose; the public site uses the cached
 * reads in ./index.ts instead.
 */
export function getDeskContent(): Repositories {
  if (contentBackend() === "github") {
    const { client, options } = github();
    return createGitHubRepositories(client, options);
  }
  return createFsRepositories();
}

/** The open pull request carrying saves that aren't live yet (GitHub backend only). */
export async function getPendingPublication(): Promise<{ number: number; html_url: string } | null> {
  if (contentBackend() !== "github") return null;
  const { client, options } = github();
  return findPendingPublication(client, options).catch(() => null);
}
