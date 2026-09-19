import { expect, test, type Page } from "@playwright/test";

// Signs in with shared demo accounts, so these run in order.
test.describe.configure({ mode: "serial" });

const STORY = "/stories/what-the-ash-remembers";
const TEASER = "Only warbands"; // paragraph 3: the last one of the teaser
const LATER = "trying to come home to"; // the final line: members only

async function signIn(page: Page, button: string, next = STORY) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole("button", { name: button }).click();
  await page.waitForURL((url) => url.pathname !== "/login");
}

test("visitors get the teaser and a way to sign in, never the rest", async ({ page, request }) => {
  const html = await (await request.get(STORY)).text();
  expect(html).toContain(TEASER);
  expect(html).not.toContain(LATER);

  await page.goto(STORY);
  await expect(page.getByText("The rest of this tale is for members.")).toBeVisible();
  const signInLink = page.getByRole("main").getByRole("link", { name: "Sign in" });
  await expect(signInLink).toHaveAttribute("href", `/login?next=${encodeURIComponent(STORY)}`);
});

test("signed-in readers without a membership are told memberships are coming", async ({ page }) => {
  await signIn(page, "Sign in as a test reader");
  await expect(page).toHaveURL(new RegExp(`${STORY}$`));
  await expect(page.getByText("Once they open, you’ll be able to read every premium tale")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await expect(page.getByText(LATER)).toHaveCount(0);
});

test("members read the whole story as one continuous text", async ({ page }) => {
  await signIn(page, "Try a membership");
  await expect(page).toHaveURL(new RegExp(`${STORY}$`));
  await expect(page.getByText(LATER)).toBeVisible();
  await expect(page.getByText("The rest of this tale is for members.")).toHaveCount(0);
  // The streamed rest continues the text: indented, and without a second initial.
  const rest = page.locator(".story-body-continued > p").first();
  await expect(rest).toHaveCSS("text-indent", /px$/);
  expect(await rest.evaluate((p) => getComputedStyle(p, "::first-letter").float)).toBe("none");
});

test("writers read premium stories in full", async ({ page }) => {
  await signIn(page, "Sign in as a writer", STORY);
  await expect(page.getByText(LATER)).toBeVisible();
});

test("free stories are the same for everyone", async ({ page }) => {
  await page.goto("/stories/the-last-lamp-of-varrow");
  await expect(page.locator(".story-body").getByText("something already inside the walls")).toBeVisible();
  await expect(page.locator(".story-body")).toHaveCount(1);
});
