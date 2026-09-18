import { expect, test } from "@playwright/test";

test.describe("library", () => {
  test("lists every published story in world order", async ({ page }) => {
    await page.goto("/stories");
    const titles = page.locator("ol article h2");
    await expect(titles).toHaveText(["Oath Beneath the Ironmarch", "The Last Lamp of Varrow", "What the Ash Remembers"]);
    await expect(page.getByText("3 stories.")).toBeVisible();
  });

  test("clicking a region on the home map filters the library", async ({ page, isMobile }) => {
    test.skip(isMobile, "Covered on desktop; the map is the same component");
    await page.goto("/");
    await page.locator("svg.world-map a[aria-label^='The Ironmarch']").click();
    await expect(page).toHaveURL(/\/stories\?region=ironmarch$/);
    await expect(page.locator("ol article h2")).toHaveText(["Oath Beneath the Ironmarch"]);
    await expect(page.getByText("1 story set in The Ironmarch.")).toBeVisible();
  });

  test("a parent region includes its sub-regions", async ({ page }) => {
    await page.goto("/stories?region=saltcrown-coast");
    await expect(page.locator("ol article h2")).toHaveText(["The Last Lamp of Varrow"]);
  });

  test("era filter toggles on and off", async ({ page }) => {
    await page.goto("/stories");
    await page.getByRole("link", { name: /^The Age of Crowns/ }).first().click();
    await expect(page).toHaveURL(/era=age-of-crowns/);
    await expect(page.locator("ol article h2")).toHaveCount(2);
    await page.getByRole("link", { name: /^The Age of Crowns/ }).first().click();
    await expect(page).toHaveURL(/\/stories$/);
    await expect(page.locator("ol article h2")).toHaveCount(3);
  });

  test("year range form narrows results and keeps other filters", async ({ page }) => {
    await page.goto("/stories?sort=title");
    await page.getByText("Years", { exact: true }).click();
    await page.getByRole("spinbutton", { name: "From" }).fill("1000");
    await page.getByRole("spinbutton", { name: "To" }).fill("1249");
    await page.getByRole("button", { name: "Apply years" }).click();
    await expect(page).toHaveURL(/from=1000/);
    await expect(page).toHaveURL(/sort=title/);
    await expect(page.locator("ol article h2")).toHaveText(["The Last Lamp of Varrow"]);
    await expect(page.getByText("between 1000 AS and 1249 AS")).toBeVisible();
  });

  test("shows a way out when nothing matches", async ({ page }) => {
    await page.goto("/stories?region=pale-heights");
    await expect(page.getByText("No tales on this shelf yet.")).toBeVisible();
    await page.getByRole("link", { name: "browse every story" }).click();
    await expect(page).toHaveURL(/\/stories$/);
  });
});

test.describe("map and timeline", () => {
  test("selecting a region on the map shows its tales", async ({ page }) => {
    await page.goto("/map?region=varrow");
    await expect(page.getByRole("heading", { name: "Varrow", level: 2 })).toBeVisible();
    await expect(page.getByText("Part of")).toBeVisible();
    await page.getByRole("link", { name: "The Last Lamp of Varrow" }).click();
    await expect(page).toHaveURL(/\/stories\/the-last-lamp-of-varrow$/);
  });

  test("timeline groups stories under their era", async ({ page }) => {
    await page.goto("/timeline");
    const crowns = page.locator("section#age-of-crowns");
    await expect(crowns.locator("h3")).toHaveText(["The Last Lamp of Varrow", "What the Ash Remembers"]);
    await expect(page.locator("section#elder-days")).toContainText("No tales from this age yet.");
  });
});
