import { expect, test, type Page } from "@playwright/test";
import { currentEra, yearIn } from "./timeline";

// The test writer sets one profile, then writes under it, so these run in order.
test.describe.configure({ mode: "serial" });

const alias = `lamplighter-${Date.now().toString(36)}`;
const penName = "Ilse Marrow";
const title = `The Ledger of Small Debts ${Date.now().toString(36)}`;

/** Next keeps the settings page alive (hidden) behind the profile, so match the profile's own paragraphs. */
const paragraph = (page: Page, text: string) => page.getByRole("paragraph").filter({ hasText: text });

async function signIn(page: Page, button: string, next = "/settings/profile") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: button }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

test("a writer sets their alias, name and a few words about themselves", async ({ page }) => {
  await signIn(page, "Sign in as a writer");
  await page.getByLabel("Name", { exact: true }).fill(penName);
  await page.getByLabel("Alias").fill(alias);
  await page.getByLabel("About you").fill("Keeper of the lamps of Varrow.");
  await expect(page.getByText(`Your profile: /profiles/${alias}`)).toBeVisible();
  await page.getByRole("button", { name: "Save profile" }).click();

  await expect(page.getByRole("status")).toContainText("Profile saved.");
  await page.getByRole("link", { name: "See your profile" }).click();
  await expect(page).toHaveURL(new RegExp(`/profiles/${alias}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(penName);
  await expect(paragraph(page, `@${alias}`)).toBeVisible();
  await expect(paragraph(page, "Keeper of the lamps of Varrow.")).toBeVisible();
  await expect(page.getByRole("heading", { name: /^(No|One|d+) tales?$/ })).toBeVisible();
});

test("an alias another account already holds is refused", async ({ page }) => {
  await signIn(page, "Sign in as the admin");
  await page.getByLabel("Name", { exact: true }).fill("The Admin");
  await page.getByLabel("Alias").fill(alias);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(paragraph(page, "Another reader already writes under that alias.")).toBeVisible();
  // Nothing saved, and the alias still belongs to the writer.
  await page.goto(`/profiles/${alias}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(penName);
});

test("the byline on a new tale carries the writer's name to their profile", async ({ page, browser }) => {
  await signIn(page, "Sign in as a writer", "/admin/stories/new");
  const form = page.getByRole("main").locator("form").filter({ visible: true, has: page.getByLabel("Title", { exact: true }) });
  await form.getByLabel("Title", { exact: true }).fill(title);
  await form.getByLabel("Story", { exact: true }).fill("Every debt in Varrow was written small, and every one of them came due.");
  await form.getByLabel("Era").selectOption(currentEra.id);
  await form.getByLabel(/^Year/).fill(String(yearIn(currentEra)));
  await form.getByLabel("Region").selectOption("silka");
  await form.getByLabel("Status").selectOption("published");
  await form.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/\/edit\?saved=created$/);

  const reader = await browser.newPage();
  await reader.goto("/stories");
  await reader.getByRole("link", { name: title, exact: true }).click();
  const byline = reader.getByRole("main").getByRole("link", { name: penName });
  await expect(byline).toHaveAttribute("href", `/profiles/${alias}`);
  await byline.click();
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText(penName);
  await expect(reader.getByRole("link", { name: title, exact: true })).toBeVisible();
  await reader.close();
});

test("visitors can read a profile, but only its owner can change it", async ({ page }) => {
  await page.goto(`/profiles/${alias}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(penName);
  await expect(page.getByRole("button", { name: "Save profile" })).toHaveCount(0);

  await page.goto("/settings/profile");
  await expect(page).toHaveURL(/\/login\?next=%2Fsettings%2Fprofile$/);
  await page.goto("/profiles/nobody-writes-here");
  await expect(page.getByRole("heading", { name: "This page isn’t on any shelf" })).toBeVisible();
});
