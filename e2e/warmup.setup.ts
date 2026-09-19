import { expect, test as setup } from "@playwright/test";

/**
 * Loads the main pages once before the parallel suites start, so no test
 * waits on a freshly started server rendering its first requests.
 */
setup("warm up the server", async ({ request }) => {
  setup.setTimeout(120_000);
  for (const path of ["/", "/stories", "/map", "/map/zarkatal", "/timeline", "/stories/the-last-lamp-of-varrow", "/stories/what-the-ash-remembers", "/login"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});
