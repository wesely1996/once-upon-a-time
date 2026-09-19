import { expect, test, type Page } from "@playwright/test";

// These tests share the one test reader account, so they run in order.
test.describe.configure({ mode: "serial" });

async function enterAsReader(page: Page, next = "") {
  await page.goto(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByRole("button", { name: "Sign in as a test reader" }).click();
  // The session cookie arrives with the redirect; wait for it before going on.
  await page.waitForURL((url) => url.pathname !== "/login");
}

test("the writer's desk sends signed-out visitors to sign in", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
  await expect(page.getByRole("button", { name: "Sign in as a test reader" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in as a writer" })).toBeVisible();
});

test("readers can sign in, can't use the desk, and can sign out", async ({ page }) => {
  await enterAsReader(page);
  await expect(page).toHaveURL(/\/stories$/);
  const header = page.getByRole("navigation", { name: "Main" });
  await expect(header).toContainText("Test reader");
  await expect(header.getByRole("link", { name: "Writer’s desk" })).toHaveCount(0);

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "This is the writer’s desk" })).toBeVisible();
  await expect(page.getByText("Oath Beneath the Ironmarch")).toHaveCount(0);

  await header.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("reading settings follow the reader's account to another device", async ({ browser }) => {
  // Device one: choose Sepia.
  const one = await browser.newPage();
  await enterAsReader(one);
  await expect(one.getByRole("navigation", { name: "Main" })).toContainText("Test reader");
  await one.getByRole("button", { name: "Display" }).click();
  await expect(one.locator("#reader-settings [data-hydrated=true]")).toBeVisible();
  const saved = one.waitForResponse((r) => r.url().endsWith("/api/me/settings") && r.request().method() === "PUT");
  await one.locator("#reader-settings").getByText("Sepia", { exact: true }).click();
  expect((await saved).status()).toBe(200);

  // Device two: a fresh browser with nothing stored locally.
  const two = await browser.newPage();
  await enterAsReader(two);
  await expect(two.locator("html")).toHaveAttribute("data-theme", "sepia");

  await one.close();
  await two.close();
});

test("sign-in never redirects off the site", async ({ page }) => {
  await enterAsReader(page, "https://evil.example/phish");
  await expect(page).toHaveURL(/^http:\/\/localhost:3100\/stories$/);
});

test("settings API refuses anonymous and invalid requests", async ({ request, page }) => {
  expect((await request.get("/api/me/settings")).status()).toBe(401);
  await enterAsReader(page);
  const response = await page.request.put("/api/me/settings", { data: { theme: "neon" } });
  expect(response.status()).toBe(400);
});
