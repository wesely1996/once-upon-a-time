import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const unique = () => Date.now().toString(36);

async function signInAsWriter(page: Page, next = "/admin") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: "Sign in as a writer" }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/[/?]/g, "\\$&")}$`));
}

async function fillStory(page: Page, { title, year = "1246", eraId = "age-of-crowns", body }: { title: string; year?: string; eraId?: string; body?: string }) {
  const form = page.getByRole("main").locator("form").filter({ visible: true });
  await form.getByLabel("Title", { exact: true }).fill(title);
  await form.getByLabel("Story", { exact: true }).fill(
    body ?? "The harbour master of Varrow kept a jar of salt on her desk.\n\nOn the night the lamps went out, the jar was empty.",
  );
  await form.getByLabel("Era").selectOption(eraId);
  await form.getByLabel(/^Year/).fill(year);
  await form.getByLabel("Region").selectOption("varrow");
  return form;
}

test("a writer publishes a story, and readers see it at once", async ({ page, browser }) => {
  await signInAsWriter(page, "/admin/stories/new");
  const title = `The Salt Oath ${unique()}`;
  const form = await fillStory(page, { title, eraId: "the-sundering", year: "1300" });

  // A year outside its era is refused, and nothing typed is lost.
  await form.getByRole("button", { name: "Save draft" }).click();
  await expect(form.getByText("The Sundering runs from 0 AS to 112 AS")).toBeVisible();
  await expect(form.getByLabel("Era")).toHaveValue("the-sundering");
  await expect(form.getByLabel("Region")).toHaveValue("varrow");
  await expect(form.getByLabel("Story", { exact: true })).toHaveValue(/jar of salt/);

  await form.getByLabel("Era").selectOption("age-of-crowns");
  await form.getByLabel(/^Year/).fill("1246");
  await form.getByLabel("Status").selectOption("published");
  await form.getByLabel("Link another story").selectOption({ label: "The Last Lamp of Varrow" });
  await form.getByLabel("Connection").selectOption("sequel");
  await form.getByRole("button", { name: "Add" }).click();
  await form.getByRole("button", { name: "Publish" }).click();

  await expect(page).toHaveURL(/\/admin\/stories\/[0-9A-Z]{26}\/edit\?saved=created$/);
  await expect(page.getByRole("status")).toContainText("Story created. It's live in the library.");

  // A reader in another browser sees it in world order, linked both ways.
  const reader = await browser.newPage();
  await reader.goto("/stories");
  const titles = await reader.locator("ol article h2").allTextContents();
  expect(titles.indexOf(title)).toBe(titles.indexOf("The Last Lamp of Varrow") - 1);
  await reader.getByRole("link", { name: "The Last Lamp of Varrow" }).first().click();
  await expect(reader.locator("section[aria-labelledby='connected-tales']")).toContainText(title);
  await reader.close();
});

test("drafts stay private but can be previewed by writers", async ({ page, browser }) => {
  await signInAsWriter(page, "/admin/stories/new");
  const title = `A quiet draft ${unique()}`;
  const form = await fillStory(page, { title });
  await form.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toContainText("Only writers can see it");

  await page.getByRole("link", { name: "Preview" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByText("Readers can't see it.")).toBeVisible();

  const reader = await browser.newPage();
  await reader.goto("/stories");
  await expect(reader.getByText(title)).toHaveCount(0);
  await reader.close();
});

test("saving over someone else's newer changes is refused", async ({ page, context }) => {
  await signInAsWriter(page, "/admin/stories/new");
  await fillStory(page, { title: `Two editors ${unique()}` });
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/edit\?saved=created$/);
  const editUrl = page.url().replace(/\?.*$/, "");

  const other = await context.newPage();
  await other.goto(editUrl);
  await other.getByRole("main").locator("form").filter({ visible: true }).getByLabel("Subtitle").fill("Saved first, in another tab.");
  await other.getByRole("button", { name: "Save draft" }).click();
  await expect(other.getByRole("status")).toContainText("Changes saved.");

  // The first tab still holds the old version.
  await page.getByRole("main").locator("form").filter({ visible: true }).getByLabel("Subtitle").fill("Saved second, from a stale page.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("changed somewhere else after you opened it");
  await other.close();
});

test("story text that would break the page is caught before saving", async ({ page }) => {
  await signInAsWriter(page, "/admin/stories/new");
  const form = await fillStory(page, { title: `Broken markup ${unique()}`, body: "A fine start.\n\n<Asde>typo</Asde>" });
  await form.getByRole("button", { name: "Save draft" }).click();
  await expect(form.getByText("Unknown component <Asde>")).toBeVisible();

  await form.getByLabel("Story", { exact: true }).fill("A fine start.\n\n<div>never closed");
  await form.getByRole("button", { name: "Save draft" }).click();
  await expect(form.getByText(/^Line 3: Expected a closing tag/)).toBeVisible();
});

test("an expired writer session can't save, and says so", async ({ page, context }) => {
  await signInAsWriter(page, "/admin/stories/new");
  const form = await fillStory(page, { title: `Too late ${unique()}` });
  await context.clearCookies();
  await form.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Your writer session has ended");
  await expect(form.getByLabel("Story", { exact: true })).toHaveValue(/jar of salt/);
});
