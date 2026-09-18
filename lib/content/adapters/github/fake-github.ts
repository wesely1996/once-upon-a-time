import { createHash } from "node:crypto";

/**
 * A tiny in-memory GitHub for tests: blobs, flat trees, commits, branches and
 * pull requests behind the REST paths the content backend uses.
 */
export function createFakeGitHub(files: Record<string, string>, base = "main") {
  const blobs = new Map<string, Uint8Array>();
  const trees = new Map<string, Map<string, string>>();
  const commits = new Map<string, { tree: string; parent: string | null; message: string }>();
  const refs = new Map<string, string>();
  const pulls: { number: number; head: string; base: string; html_url: string; title: string }[] = [];
  const hash = (value: string) => createHash("sha1").update(value).digest("hex");
  const hooks = { beforeFastForward: undefined as undefined | ((branch: string) => void) };

  const putBlob = (bytes: Uint8Array) => {
    const sha = hash(`blob:${Buffer.from(bytes).toString("base64")}`);
    blobs.set(sha, bytes);
    return sha;
  };
  const putTree = (entries: Map<string, string>) => {
    const sha = hash(`tree:${JSON.stringify([...entries].sort())}`);
    trees.set(sha, entries);
    return sha;
  };
  const putCommit = (tree: string, parent: string | null, message: string) => {
    const sha = hash(`commit:${tree}:${parent}:${message}:${commits.size}`);
    commits.set(sha, { tree, parent, message });
    return sha;
  };

  const initial = new Map(Object.entries(files).map(([path, content]) => [path, putBlob(new TextEncoder().encode(content))]));
  refs.set(base, putCommit(putTree(initial), null, "initial"));

  const treeAt = (ref: string) => {
    const commit = commits.get(refs.get(ref) ?? ref);
    if (!commit) throw new Error(`unknown ref ${ref}`);
    return trees.get(commit.tree)!;
  };
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const path = url.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, "");
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const accept = new Headers(init?.headers).get("Accept") ?? "";
    let m: RegExpMatchArray | null;

    if (method === "GET" && (m = path.match(/^\/git\/ref\/heads\/(.+)$/))) {
      const sha = refs.get(decodeURIComponent(m[1]));
      return sha ? json(200, { object: { sha } }) : json(404, { message: "Not Found" });
    }
    if (method === "GET" && (m = path.match(/^\/contents\/(.+)$/))) {
      const tree = treeAt(url.searchParams.get("ref")!);
      const file = decodeURIComponent(m[1]);
      const sha = tree.get(file);
      if (sha) return accept.includes("raw") ? new Response(new TextDecoder().decode(blobs.get(sha))) : json(200, { type: "file" });
      const children = [...tree.keys()].filter((p) => p.startsWith(`${file}/`)).map((p) => ({ name: p.slice(file.length + 1), type: "file" }));
      return children.length ? json(200, children) : json(404, { message: "Not Found" });
    }
    if (method === "GET" && (m = path.match(/^\/git\/commits\/(\w+)$/))) {
      return json(200, { tree: { sha: commits.get(m[1])!.tree } });
    }
    if (method === "POST" && path === "/git/blobs") {
      const bytes = body.encoding === "base64" ? new Uint8Array(Buffer.from(body.content, "base64")) : new TextEncoder().encode(body.content);
      return json(201, { sha: putBlob(bytes) });
    }
    if (method === "POST" && path === "/git/trees") {
      const entries = new Map(trees.get(body.base_tree)!);
      for (const entry of body.tree as { path: string; sha: string | null }[]) {
        if (entry.sha === null) entries.delete(entry.path);
        else entries.set(entry.path, entry.sha);
      }
      return json(201, { sha: putTree(entries) });
    }
    if (method === "POST" && path === "/git/commits") {
      return json(201, { sha: putCommit(body.tree, body.parents[0], body.message) });
    }
    if (method === "POST" && path === "/git/refs") {
      const branch = body.ref.replace("refs/heads/", "");
      if (refs.has(branch)) return json(422, { message: "Reference already exists" });
      refs.set(branch, body.sha);
      return json(201, {});
    }
    if (method === "PATCH" && (m = path.match(/^\/git\/refs\/heads\/(.+)$/))) {
      const branch = decodeURIComponent(m[1]);
      hooks.beforeFastForward?.(branch);
      const current = refs.get(branch);
      if (!current) return json(404, { message: "Not Found" });
      if (commits.get(body.sha)?.parent !== current) return json(422, { message: "Update is not a fast forward" });
      refs.set(branch, body.sha);
      return json(200, {});
    }
    if (method === "GET" && path === "/pulls") {
      const head = url.searchParams.get("head")!.split(":")[1];
      return json(200, pulls.filter((p) => p.head === head && p.base === url.searchParams.get("base")));
    }
    if (method === "POST" && path === "/pulls") {
      const pull = { number: pulls.length + 1, head: body.head, base: body.base, title: body.title, html_url: `https://github.com/pulls/${pulls.length + 1}` };
      pulls.push(pull);
      return json(201, pull);
    }
    return json(500, { message: `fake GitHub has no route for ${method} ${path}` });
  };

  return {
    fetch: fetchImpl,
    refs,
    pulls,
    hooks,
    commitMessage: (branch: string) => commits.get(refs.get(branch)!)?.message,
    /** File at a branch, as text (or null). */
    read(branch: string, path: string) {
      const sha = treeAt(branch).get(path);
      return sha ? new TextDecoder().decode(blobs.get(sha)) : null;
    },
    paths: (branch: string) => [...treeAt(branch).keys()],
    /** Simulates someone else committing to a branch. */
    advance(branch: string) {
      const parent = refs.get(branch)!;
      refs.set(branch, putCommit(commits.get(parent)!.tree, parent, "someone else"));
    },
  };
}
