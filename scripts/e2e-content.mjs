// Content for an end-to-end run: the world as it really is (regions, eras, maps)
// plus the fixture stories in e2e/fixtures, so tests have something to read and
// can create and edit stories without touching the real library.
import { cp, mkdir, rm } from "node:fs/promises";

const target = ".e2e-content";
await rm(target, { recursive: true, force: true });
await mkdir(`${target}/data`, { recursive: true });

for (const file of ["regions.json", "timeline.json", "maps.json"]) {
  await cp(`data/${file}`, `${target}/data/${file}`);
}
await cp("e2e/fixtures/data/stories.json", `${target}/data/stories.json`);
await cp("e2e/fixtures/data/world.json", `${target}/data/world.json`);
await cp("e2e/fixtures/content", `${target}/content`, { recursive: true });
await cp("public/covers", `${target}/public/covers`, { recursive: true }).catch(() => {});

console.log(`[e2e] world data + fixture stories copied to ${target}/`);
