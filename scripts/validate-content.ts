/**
 * Validates data/*.json and content/stories/*.mdx against the schemas and
 * cross-references. Exits non-zero on errors (warnings are reported only).
 *
 *   npm run validate:content
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { validateContent } from "../lib/content/validate";

const root = process.cwd();
const readJson = (file: string): unknown => JSON.parse(readFileSync(path.join(root, file), "utf8"));

const bodiesDir = path.join(root, "content", "stories");
const bodies = new Map(
  readdirSync(bodiesDir)
    .filter((file) => file.endsWith(".mdx"))
    .map((file) => [path.basename(file, ".mdx"), readFileSync(path.join(bodiesDir, file), "utf8")]),
);

const issues = validateContent({
  stories: readJson("data/stories.json"),
  regions: readJson("data/regions.json"),
  timeline: readJson("data/timeline.json"),
  maps: readJson("data/maps.json"),
  bodies,
  assetExists: (publicPath) => existsSync(path.join(root, "public", publicPath)),
});

for (const issue of issues) {
  const tag = issue.level === "error" ? "✖ error  " : "▲ warning";
  console.log(`${tag} ${issue.where}: ${issue.message}`);
}

const errors = issues.filter((i) => i.level === "error").length;
const warnings = issues.length - errors;
console.log(`\n${bodies.size} story bodies checked · ${errors} error(s) · ${warnings} warning(s)`);
process.exit(errors > 0 ? 1 : 0);
