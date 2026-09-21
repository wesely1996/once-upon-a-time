import { expect, test } from "@playwright/test";
import { emptyEra, eraName, fixtureStory, fixtureTitlesInEra, publishedFixtureCount, yearSuffix } from "./timeline";

// Everything era/year/suffix-shaped is derived from the timeline + fixtures (one source of truth).
const lamp = fixtureStory("the-last-lamp-of-varrow");
const oath = fixtureStory("oath-beneath-the-ironmarch");
const ash = fixtureStory("what-the-ash-remembers");
const lampEra = lamp.timeline.eraId;
const lampEraName = eraName(lampEra);
const titlesInLampEra = fixtureTitlesInEra(lampEra);
// A year window that brackets the Lamp but not the earlier (Oath) or later (Ash) tale.
const yearFrom = Math.floor((oath.timeline.year + lamp.timeline.year) / 2);
const yearTo = Math.floor((lamp.timeline.year + ash.timeline.year) / 2);
const eraLinkName = new RegExp(`^${lampEraName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);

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
    await page.locator("svg.region-map a[aria-label^='Silka Trade Federation']").click();
    await expect(page).toHaveURL(/\/stories\?region=silka$/);
    await expect(page.locator("ol article h2")).toHaveText(["The Last Lamp of Varrow"]);
    await expect(page.getByText("1 story set in Silka Trade Federation.")).toBeVisible();
  });

  test("a nation includes its provinces", async ({ page }) => {
    // The Oath is set in Graccen, a province of Zarkatal.
    await page.goto("/stories?region=zarkatal");
    await expect(page.locator("ol article h2")).toHaveText(["Oath Beneath the Ironmarch"]);
  });

  test("era filter toggles on and off", async ({ page }) => {
    await page.goto("/stories");
    await page.getByRole("link", { name: eraLinkName }).first().click();
    await expect(page).toHaveURL(new RegExp(`era=${lampEra}`));
    await expect(page.locator("ol article h2")).toHaveCount(titlesInLampEra.length);
    await page.getByRole("link", { name: eraLinkName }).first().click();
    await expect(page).toHaveURL(/\/stories$/);
    await expect(page.locator("ol article h2")).toHaveCount(publishedFixtureCount);
  });

  test("year range form narrows results and keeps other filters", async ({ page }) => {
    await page.goto("/stories?sort=title");
    await page.getByText("Years", { exact: true }).click();
    await page.getByRole("spinbutton", { name: "From" }).fill(String(yearFrom));
    await page.getByRole("spinbutton", { name: "To" }).fill(String(yearTo));
    await page.getByRole("button", { name: "Apply years" }).click();
    await expect(page).toHaveURL(new RegExp(`from=${yearFrom}`));
    await expect(page).toHaveURL(/sort=title/);
    await expect(page.locator("ol article h2")).toHaveText([lamp.title]);
    await expect(page.getByText(`between ${yearFrom} ${yearSuffix} and ${yearTo} ${yearSuffix}`)).toBeVisible();
  });

  test("shows a way out when nothing matches", async ({ page }) => {
    await page.goto("/stories?region=adenber");
    await expect(page.getByText("No tales on this shelf yet.")).toBeVisible();
    await page.getByRole("link", { name: "browse every story" }).click();
    await expect(page).toHaveURL(/\/stories$/);
  });
});

test.describe("map and timeline", () => {
  test("selecting a nation on the map shows its tales", async ({ page }) => {
    await page.goto("/map?region=silka");
    await expect(page.getByRole("heading", { name: "Silka Trade Federation", level: 2 })).toBeVisible();
    await page.getByRole("link", { name: "The Last Lamp of Varrow" }).click();
    await expect(page).toHaveURL(/\/stories\/the-last-lamp-of-varrow$/);
  });

  test("a nation's detail map shows its provinces", async ({ page }) => {
    await page.goto("/map?region=zarkatal");
    await page.getByRole("link", { name: "Open the map of Zarkatal" }).click();
    await expect(page).toHaveURL(/\/map\/zarkatal$/);
    await expect(page.getByRole("heading", { name: "The map of Zarkatal", level: 1 })).toBeVisible();
    await page.locator("svg.region-map a[aria-label^='Graccen']").click();
    await expect(page).toHaveURL(/\/map\/zarkatal\?region=graccen$/);
    await expect(page.getByText("A province of")).toBeVisible();
    await expect(page.getByRole("link", { name: "Oath Beneath the Ironmarch" })).toBeVisible();
  });

  test("unknown maps are a real 404", async ({ request }) => {
    expect((await request.get("/map/atlantis")).status()).toBe(404);
  });

  test("timeline groups stories under their era", async ({ page }) => {
    await page.goto("/timeline");
    await expect(page.locator(`section#${lampEra}`).locator("h3")).toHaveText(titlesInLampEra);
    await expect(page.locator(`section#${emptyEra.id}`)).toContainText("No tales from this age yet.");
  });
});
