// Fresh copy of the content for an end-to-end run, so tests that create and
// edit stories never touch the real data/ and content/ folders.
import { cp, rm } from "node:fs/promises";

const target = ".e2e-content";
await rm(target, { recursive: true, force: true });
for (const dir of ["data", "content", "public/covers"]) {
  await cp(dir, `${target}/${dir}`, { recursive: true }).catch(() => {});
}
console.log(`[e2e] content copied to ${target}/`);
