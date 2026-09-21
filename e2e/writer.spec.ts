import { expect, test, type Page } from "@playwright/test";
import { currentEra, eraForYear, eraSpan, fixtureStory, yearIn } from "./timeline";

// One year before the fixture "The Last Lamp of Varrow", in whatever era owns it.
const beforeLampYear = fixtureStory("the-last-lamp-of-varrow").timeline.year - 1;

test.describe.configure({ mode: "serial" });

const unique = () => Date.now().toString(36);

async function signInAsWriter(page: Page, next = "/admin") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: "Sign in as a writer" }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/[/?]/g, "\\$&")}$`));
}

async function fillStory(
  page: Page,
  { title, year = String(yearIn(currentEra)), eraId = currentEra.id, body }: { title: string; year?: string; eraId?: string; body?: string },
) {
  const form = page.getByRole("main").locator("form").filter({ visible: true });
  await form.getByLabel("Title", { exact: true }).fill(title);
  await form.getByLabel("Story", { exact: true }).fill(
    body ?? "The harbour master of Varrow kept a jar of salt on her desk.\n\nOn the night the lamps went out, the jar was empty.",
  );
  await form.getByLabel("Era").selectOption(eraId);
  await form.getByLabel(/^Year/).fill(year);
  await form.getByLabel("Region").selectOption("silka");
  return form;
}

test("a writer publishes a story, and readers see it at once", async ({ page, browser }) => {
  await signInAsWriter(page, "/admin/stories/new");
  const title = `The Salt Oath ${unique()}`;
  // The new tale sits just before the fixture "The Last Lamp of Varrow", in whatever
  // era owns that year — so the chronological order below holds on any timeline.
  const era = eraForYear(beforeLampYear);
  const form = await fillStory(page, { title, eraId: era.id, year: String(era.startYear - 1) });

  // A year outside its era is refused, and nothing typed is lost.
  await form.getByRole("button", { name: "Save draft" }).click();
  await expect(form.getByText(`${era.name} runs from ${eraSpan(era)}`)).toBeVisible();
  await expect(form.getByLabel("Era")).toHaveValue(era.id);
  await expect(form.getByLabel("Region")).toHaveValue("silka");
  await expect(form.getByLabel("Story", { exact: true })).toHaveValue(/jar of salt/);

  await form.getByLabel("Era").selectOption(era.id);
  await form.getByLabel(/^Year/).fill(String(beforeLampYear));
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
  // The new tale is older than The Last Lamp (its sequel), so it sorts before it in world order.
  // (Not exact adjacency: other specs publish in parallel into the shared store.)
  expect(titles).toContain(title);
  expect(titles.indexOf(title)).toBeLessThan(titles.indexOf("The Last Lamp of Varrow"));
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

test("a writer restores an earlier version, and readers see it at once", async ({ page, browser }) => {
  await signInAsWriter(page, "/admin/stories/new");
  const title = `The Tide Ledger ${unique()}`;
  const form = await fillStory(page, { title, body: "The first telling: the ledger went down with the ship." });
  await form.getByLabel("Status").selectOption("published");
  await form.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/\/edit\?saved=created$/);
  const history = page.getByRole("region", { name: "Earlier versions" });
  await expect(history).toContainText("None yet");

  const edit = page.getByRole("main").locator("form").filter({ visible: true, has: page.getByLabel("Title", { exact: true }) });
  await edit.getByLabel("Title", { exact: true }).fill(`${title}, retold`);
  await edit.getByLabel("Story", { exact: true }).fill("The second telling: the ledger was never aboard.");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(/\/edit\?saved=updated$/);
  await expect(history.getByRole("listitem")).toHaveCount(1);
  await expect(history).toContainText(`titled “${title}”`);

  await history.getByRole("button", { name: /^Restore the version saved/ }).click();
  await expect(page).toHaveURL(/\/edit\?saved=restored$/);
  await expect(page.getByRole("status")).toContainText("Earlier version restored.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Edit ${title}`);
  // The version it replaced is kept, so the restore can be undone.
  await expect(history.getByRole("listitem")).toHaveCount(2);
  await expect(history.getByRole("listitem").first()).toContainText(`titled “${title}, retold”`);

  const reader = await browser.newPage();
  await reader.goto("/stories");
  await reader.getByRole("link", { name: title, exact: true }).click();
  await expect(reader.locator(".story-body")).toContainText("the ledger went down with the ship");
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

test("a writer adds a character to the World, and a story can point at it", async ({ page, browser }) => {
  const name = `Bren of the Ashen Reach ${unique()}`;
  const slug = `bren-${unique()}`;
  await signInAsWriter(page, "/admin/world/new?kind=character");
  const form = page.getByRole("main").locator("form").filter({ visible: true });
  await form.getByLabel("Name").fill(name);
  await form.getByLabel("Address").fill(slug);
  await form.getByLabel("In one line").fill("A smith who became a captain.");
  await form.getByLabel("The full account").fill(`Bren was born in @varrow and left it twice.`);
  await form.getByLabel("Region").selectOption("silka");
  await form.getByLabel("Status").selectOption("published");
  await form.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/\/admin\/world\/[0-9A-Z]{26}\/edit\?saved=created$/);
  await expect(page.getByRole("status")).toContainText("It's live in the World.");

  // Readers find it in the World, with its own @mention working.
  const reader = await browser.newPage();
  await reader.goto("/world/characters");
  await reader.getByRole("link", { name, exact: true }).click();
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(reader.locator("a.mention", { hasText: "Varrow" })).toHaveAttribute("href", "/world/locations/varrow");

  // And a story written afterwards can point at the new character.
  await page.goto("/admin/stories/new");
  const story = await fillStory(page, { title: `The Smith's Oath ${unique()}`, body: `It was @${slug} who held the line.` });
  await story.getByLabel("Status").selectOption("published");
  await story.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(/\/edit\?saved=created$/);
  await page.getByRole("link", { name: "View on the site" }).click();
  await expect(page.locator(".story-body a.mention", { hasText: name })).toHaveAttribute("href", `/world/characters/${slug}`);
  await reader.close();
});
