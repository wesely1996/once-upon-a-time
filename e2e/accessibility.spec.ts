import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = ["/", "/stories", "/stories?region=zarkatal", "/stories/the-last-lamp-of-varrow", "/stories/what-the-ash-remembers", "/map?region=zarkatal", "/map/zarkatal?region=graccen", "/timeline", "/settings"];

for (const theme of ["paper", "sepia", "night"] as const) {
  test.describe(`axe (${theme})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("vermunt:reader-settings", JSON.stringify({ theme: t })), theme);
    });

    for (const path of pages) {
      test(`${path} has no WCAG A/AA violations`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  });
}

test("map regions are reachable by keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "Keyboard navigation is a desktop concern");
  await page.goto("/map");
  const region = page.locator("svg.region-map a[aria-label^='Natumra']");
  await region.focus();
  await expect(region).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/map\?region=natumra$/);
  await expect(page.getByRole("heading", { name: "Natumra", level: 2 })).toBeVisible();
});
