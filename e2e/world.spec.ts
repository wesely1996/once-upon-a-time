import { expect, test } from "@playwright/test";

test.describe("the World", () => {
  test("lists characters and locations, and opens one", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "World" }).click();
    await expect(page).toHaveURL(/\/world$/);

    const characters = page.getByRole("region", { name: "Characters" });
    await expect(characters).toContainText("Ilse Marrow");
    await expect(characters).toContainText("The last lamplighter of Varrow");
    await expect(page.getByRole("region", { name: "Locations" })).toContainText("Varrow");

    await characters.getByRole("link", { name: "Ilse Marrow" }).click();
    await expect(page).toHaveURL(/\/world\/characters\/ilse-marrow$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ilse Marrow");
    await expect(page.getByText("Character of Silka")).toBeVisible();
  });

  test("an unknown entry is a real 404", async ({ page }) => {
    const response = await page.goto("/world/characters/nobody-at-all");
    expect(response?.status()).toBe(404);
  });
});

test.describe("@mentions", () => {
  test("carry a reader from a story into the World", async ({ page }) => {
    await page.goto("/stories/the-last-lamp-of-varrow");
    const mention = page.locator(".story-body a.mention", { hasText: "Varrow" }).first();
    await expect(mention).toHaveAttribute("href", "/world/locations/varrow");
    await mention.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Varrow");
  });

  test("link the World to itself", async ({ page }) => {
    await page.goto("/world/locations/varrow");
    const mention = page.locator("a.mention", { hasText: "Ilse Marrow" });
    await expect(mention).toHaveAttribute("href", "/world/characters/ilse-marrow");
    await mention.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ilse Marrow");
    // And back again, from the character to the place.
    await expect(page.locator("a.mention", { hasText: "Varrow" })).toHaveAttribute("href", "/world/locations/varrow");
  });
});
