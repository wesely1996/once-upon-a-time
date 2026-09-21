import { expect, test } from "@playwright/test";
import { fixtureStory, yearSuffix } from "./timeline";

const STORAGE_KEY = "vermunt:reader-settings";
// The "Earlier" nav on The Last Lamp points at the Oath (the previous tale in world order).
const earlierYear = fixtureStory("oath-beneath-the-ironmarch").timeline.year;

test.describe("story page", () => {
  test("renders a free story in full with links and chronology", async ({ page }) => {
    await page.goto("/stories/the-last-lamp-of-varrow");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Last Lamp of Varrow");
    await expect(page.locator(".story-body")).toContainText("something already inside the walls");
    const connected = page.locator("section[aria-labelledby='connected-tales']");
    await expect(connected).toContainText("Continues in");
    await expect(connected).toContainText("What the Ash Remembers");
    await expect(page.getByRole("link", { name: `Earlier, ${earlierYear} ${yearSuffix}`, exact: false })).toBeVisible();
  });

  test("premium text never reaches anonymous readers", async ({ page, request }) => {
    const html = await (await request.get("/stories/what-the-ash-remembers")).text();
    expect(html).toContain("Only warbands");
    expect(html).not.toContain("standing slab");
    expect(html).not.toContain("trying to come home to");

    await page.goto("/stories/what-the-ash-remembers");
    await expect(page.getByText("The rest of this tale is for members.")).toBeVisible();
  });

  test("unknown stories return a real 404", async ({ request }) => {
    expect((await request.get("/stories/no-such-tale")).status()).toBe(404);
  });
});

test.describe("reading settings", () => {
  test("theme choice applies immediately and survives a reload", async ({ page }) => {
    await page.goto("/stories/the-last-lamp-of-varrow");
    await page.getByRole("button", { name: "Display" }).click();
    await expect(page.locator("#reader-settings [data-hydrated=true]")).toBeVisible();
    await page.locator("#reader-settings").getByText("Sepia", { exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "sepia");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "sepia");
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(241, 231, 210)");
  });

  test("saved settings are applied before first paint", async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ theme: "night", fontId: "atkinson", fontSize: 6 }));
    }, STORAGE_KEY);
    // Record what <html> looked like at DOMContentLoaded, before React hydrates.
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        (window as unknown as { __early: string }).__early = JSON.stringify({ ...document.documentElement.dataset });
      });
    });
    await page.goto("/stories/the-last-lamp-of-varrow");
    const early = JSON.parse(await page.evaluate(() => (window as unknown as { __early: string }).__early));
    expect(early).toMatchObject({ theme: "night", font: "atkinson", size: "6" });
    await expect(page.locator(".story-body")).toHaveCSS("font-size", "26px");
  });

  test("auto theme follows the device colour scheme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
  });

  test("font size, spacing and margins change the reading column", async ({ page }) => {
    await page.goto("/settings");
    // The header popover holds a second copy of the panel; use the page's own.
    const panel = page.getByRole("main");
    await expect(panel.locator("[data-hydrated=true]")).toBeVisible();
    const body = panel.locator(".story-body");
    await expect(body).toHaveCSS("font-size", "19px");

    // The radios are visually hidden; readers click the visible label.
    await panel.locator("label", { has: page.getByRole("radio", { name: "23.5 pixels" }) }).click();
    await expect(panel.getByRole("radio", { name: "23.5 pixels" })).toBeChecked();
    await expect(body).toHaveCSS("font-size", "23.5px");

    await panel.getByText("Loose", { exact: true }).click();
    await expect(body).toHaveCSS("line-height", `${23.5 * 1.9}px`);

    await panel.getByText("Reset to defaults").click();
    await expect(body).toHaveCSS("font-size", "19px");
  });

  test("the display panel closes with Escape", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Display" }).click();
    const panel = page.locator("#reader-settings");
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });
});
