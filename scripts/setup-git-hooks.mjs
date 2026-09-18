// Points git at the repo's committed hooks (.githooks). Runs on `npm install`
// via the "prepare" script; a no-op outside a git checkout (e.g. Vercel builds).
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

if (existsSync(".git")) {
  try {
    execFileSync("git", ["config", "core.hooksPath", ".githooks"], { stdio: "ignore" });
  } catch {
    // git not available: nothing to set up.
  }
}
