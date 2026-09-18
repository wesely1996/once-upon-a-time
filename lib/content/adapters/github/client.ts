/**
 * The few GitHub REST calls the content backend needs (Git Data API + pull
 * requests). `fetch` is injectable so tests can run against a fake GitHub.
 */

export class GitHubError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface GitHubClientOptions {
  token: string;
  /** "owner/name" */
  repo: string;
  fetch?: typeof fetch;
  apiUrl?: string;
}

export type TreeEntry = { path: string; mode: "100644"; type: "blob"; sha: string | null };

export function createGitHubClient({ token, repo, fetch: doFetch = fetch, apiUrl = "https://api.github.com" }: GitHubClientOptions) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error(`GITHUB_CONTENT_REPO must look like "owner/name", got "${repo}".`);
  const [owner] = repo.split("/");

  async function call<T>(method: string, path: string, body?: unknown, accept = "application/vnd.github+json"): Promise<T> {
    const response = await doFetch(`${apiUrl}/repos/${repo}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: accept,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "once-upon-a-time",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new GitHubError(response.status, `GitHub ${method} ${path} failed (${response.status}): ${detail.slice(0, 200)}`);
    }
    return (accept.includes("raw") ? await response.text() : await response.json()) as T;
  }

  const branchPath = (branch: string) => branch.split("/").map(encodeURIComponent).join("/");

  return {
    owner,
    /** Commit sha at the tip of a branch, or null if the branch doesn't exist. */
    async branchHead(branch: string): Promise<string | null> {
      try {
        return (await call<{ object: { sha: string } }>("GET", `/git/ref/heads/${branchPath(branch)}`)).object.sha;
      } catch (error) {
        if (error instanceof GitHubError && error.status === 404) return null;
        throw error;
      }
    },
    /** File contents at a commit, or null if missing. */
    async readFile(path: string, ref: string): Promise<string | null> {
      try {
        return await call<string>("GET", `/contents/${path}?ref=${ref}`, undefined, "application/vnd.github.raw+json");
      } catch (error) {
        if (error instanceof GitHubError && error.status === 404) return null;
        throw error;
      }
    },
    /** File names in a directory at a commit ([] if the directory doesn't exist). */
    async listDirectory(path: string, ref: string): Promise<string[]> {
      try {
        const entries = await call<{ name: string; type: string }[]>("GET", `/contents/${path}?ref=${ref}`);
        return entries.filter((e) => e.type === "file").map((e) => e.name);
      } catch (error) {
        if (error instanceof GitHubError && error.status === 404) return [];
        throw error;
      }
    },
    async commitTree(sha: string): Promise<string> {
      return (await call<{ tree: { sha: string } }>("GET", `/git/commits/${sha}`)).tree.sha;
    },
    async createBlob(content: string | Uint8Array): Promise<string> {
      const body =
        typeof content === "string"
          ? { content, encoding: "utf-8" }
          : { content: Buffer.from(content).toString("base64"), encoding: "base64" };
      return (await call<{ sha: string }>("POST", "/git/blobs", body)).sha;
    },
    async createTree(baseTree: string, entries: TreeEntry[]): Promise<string> {
      return (await call<{ sha: string }>("POST", "/git/trees", { base_tree: baseTree, tree: entries })).sha;
    },
    async createCommit(message: string, tree: string, parent: string): Promise<string> {
      return (await call<{ sha: string }>("POST", "/git/commits", { message, tree, parents: [parent] })).sha;
    },
    /** Creates a branch; returns false if it already exists. */
    async createBranch(branch: string, sha: string): Promise<boolean> {
      try {
        await call("POST", "/git/refs", { ref: `refs/heads/${branch}`, sha });
        return true;
      } catch (error) {
        if (error instanceof GitHubError && error.status === 422) return false;
        throw error;
      }
    },
    /** Fast-forwards a branch; returns false if it moved meanwhile (or was deleted). */
    async fastForward(branch: string, sha: string): Promise<boolean> {
      try {
        await call("PATCH", `/git/refs/heads/${branchPath(branch)}`, { sha, force: false });
        return true;
      } catch (error) {
        if (error instanceof GitHubError && (error.status === 422 || error.status === 404)) return false;
        throw error;
      }
    },
    async findOpenPullRequest(head: string, base: string): Promise<{ number: number; html_url: string } | null> {
      const pulls = await call<{ number: number; html_url: string }[]>(
        "GET",
        `/pulls?state=open&head=${encodeURIComponent(`${owner}:${head}`)}&base=${encodeURIComponent(base)}`,
      );
      return pulls[0] ?? null;
    },
    async openPullRequest(head: string, base: string, title: string, body: string): Promise<{ number: number; html_url: string }> {
      return call("POST", "/pulls", { head, base, title, body });
    },
  };
}

export type GitHubClient = ReturnType<typeof createGitHubClient>;
