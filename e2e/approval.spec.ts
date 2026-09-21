import { expect, test, type Browser, type Page } from "@playwright/test";
import { currentEra, yearIn } from "./timeline";

// One applicant goes through the invite, approval, writing and withdrawal, in order.
test.describe.configure({ mode: "serial" });

async function signInWithTestAccount(browser: Browser, button: string) {
  const page = await browser.newPage();
  await page.goto("/login?next=%2Fadmin");
  await page.getByRole("button", { name: button }).click();
  await page.waitForURL((url) => url.pathname === "/admin");
  return page;
}

/** A brand-new test account arrives through the invite link and sends its request. */
async function joinThroughInvite(browser: Browser, url: string) {
  const page = await browser.newPage();
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Write for Vermunt" })).toBeVisible();
  await page.getByRole("button", { name: "Join as a new test account" }).click();
  await page.waitForURL((u) => u.pathname === "/admin");
  const name = ((await page.getByRole("navigation", { name: "Main" }).textContent()) ?? "").match(/New writer [0-9a-f]{8}/)?.[0] ?? "";
  expect(name).not.toBe("");
  return { page, name };
}

const storyForm = (page: Page) => page.getByRole("main").locator("form").filter({ visible: true, has: page.getByLabel("Title", { exact: true }) });
const inviteLink = async (admin: Page) => {
  await admin.goto("/admin/writers");
  return admin.getByRole("textbox", { name: "Invite link for new writers" }).inputValue();
};

let applicant: Page;
let admin: Page;
let applicantName = "";
let storyEditUrl = "";
const title = `The Ferryman's Debt ${Date.now().toString(36)}`;

test.afterAll(async () => {
  await applicant?.close();
  await admin?.close();
});

test("the sign-in page only signs in: new writers need the admin's invite", async ({ page }) => {
  await page.goto("/login");
  const main = page.getByRole("main");
  await expect(main).toContainText("New writers join by invitation");
  await expect(main.getByRole("button", { name: /ask to write|enter as a reader/i })).toHaveCount(0);

  // A made-up invite doesn't open anything.
  await page.goto("/join/not-the-real-invite");
  await expect(page.getByRole("heading", { name: "This invitation has expired" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Join as a new test account" })).toHaveCount(0);
});

test("a writer joins through the invite link and waits for the admin, who approves them", async ({ browser }) => {
  admin = await signInWithTestAccount(browser, "Sign in as the admin");
  const url = await inviteLink(admin);
  expect(url).toMatch(/\/join\/[A-Za-z0-9_-]{32}$/);

  ({ page: applicant, name: applicantName } = await joinThroughInvite(browser, url));
  await expect(applicant.getByRole("heading", { name: "Your request to write is waiting" })).toBeVisible();
  // Nothing at the desk works yet, not even a direct link.
  await applicant.goto("/admin/stories/new");
  await expect(applicant.getByRole("heading", { name: "Your request to write is waiting" })).toBeVisible();

  await admin.goto("/admin");
  const desk = admin.getByRole("navigation", { name: "Writer's desk" });
  await expect(desk.getByRole("link", { name: /Writers \d+ requests? waiting/ })).toBeVisible();
  await desk.getByRole("link", { name: /^Writers/ }).click();
  const waiting = admin.getByRole("region", { name: "Waiting for you" });
  await expect(waiting).toContainText(applicantName);
  await waiting.getByRole("button", { name: `Approve: ${applicantName}` }).click();
  await expect(admin.getByRole("status")).toContainText(`${applicantName} can now write.`);
  await expect(admin.getByRole("region", { name: "Writers", exact: true })).toContainText(applicantName);
});

test("an approved writer publishes under their own name", async () => {
  await applicant.goto("/admin");
  await expect(applicant.getByRole("heading", { name: "Your stories" })).toBeVisible();
  await expect(applicant.getByText("You haven’t written a story yet.")).toBeVisible();
  // Other writers' stories aren't on their desk.
  await expect(applicant.getByText("The Last Lamp of Varrow")).toHaveCount(0);

  await applicant.goto("/admin/stories/new");
  const form = storyForm(applicant);
  await form.getByLabel("Title", { exact: true }).fill(title);
  await form.getByLabel("Story", { exact: true }).fill("The ferryman of the Ashen Reach never took coin twice from the same traveller.");
  await form.getByLabel("Era").selectOption(currentEra.id);
  await form.getByLabel(/^Year/).fill(String(yearIn(currentEra)));
  await form.getByLabel("Region").selectOption("silka");
  await expect(form.getByLabel("Written by")).toHaveCount(0);
  await form.getByLabel("Status").selectOption("published");
  await form.getByRole("button", { name: "Publish" }).click();
  await expect(applicant).toHaveURL(/\/edit\?saved=created$/);
  storyEditUrl = applicant.url().replace(/\?.*$/, "");

  await applicant.goto("/stories");
  await applicant.getByRole("link", { name: title, exact: true }).click();
  await expect(applicant.getByRole("main")).toContainText(`Written by ${applicantName}`);
});

test("writers can't open each other's stories; the admin can open any", async ({ browser }) => {
  const other = await signInWithTestAccount(browser, "Sign in as a writer");
  await other.goto(storyEditUrl);
  await expect(other.getByRole("heading", { name: "This story isn’t yours to edit" })).toBeVisible();
  await expect(other.getByText(`It was written by ${applicantName}.`)).toBeVisible();
  await other.goto(`${storyEditUrl.replace(/\/edit$/, "")}/preview`);
  await expect(other.getByRole("heading", { name: "This story isn’t yours to edit" })).toBeVisible();
  await other.close();

  await admin.goto("/admin");
  const row = admin.getByRole("row").filter({ hasText: title });
  await expect(row).toContainText(applicantName);
  await admin.goto(storyEditUrl);
  await expect(storyForm(admin).getByLabel("Written by")).toHaveValue(/^dev-applicant-/);
});

test("a declined applicant is a plain reader again, with no way to ask on their own", async ({ browser }) => {
  const { page: declined, name } = await joinThroughInvite(browser, await inviteLink(admin));

  await admin.goto("/admin/writers");
  await admin.getByRole("button", { name: `Decline: ${name}` }).click();
  await expect(admin.getByRole("status")).toContainText(`${name}'s request was declined. They're a reader again`);
  await expect(admin.getByRole("region", { name: "Waiting for you" })).not.toContainText(name);
  await expect(admin.getByRole("region", { name: "Writers", exact: true })).not.toContainText(name);
  // The desk menu's count follows at once.
  await expect(admin.getByRole("navigation", { name: "Writer's desk" }).getByRole("link", { name: /^Writers/ })).toHaveText("Writers");

  await declined.goto("/admin");
  await expect(declined.getByRole("heading", { name: "This is the writer’s desk" })).toBeVisible();
  await expect(declined.getByText("Writers join by invitation")).toBeVisible();
  await expect(declined.getByRole("button", { name: /ask to write/i })).toHaveCount(0);
  await declined.close();
});

test("a new invite link retires the old one", async ({ browser }) => {
  const old = await inviteLink(admin);
  await admin.getByRole("button", { name: /Make a new link/ }).click();
  await expect(admin.getByText("The old one no longer works.")).toBeVisible();
  await expect(admin.getByRole("textbox", { name: "Invite link for new writers" })).not.toHaveValue(old);
  const fresh = await admin.getByRole("textbox", { name: "Invite link for new writers" }).inputValue();
  expect(fresh).not.toBe(old);

  const visitor = await browser.newPage();
  await visitor.goto(old);
  await expect(visitor.getByRole("heading", { name: "This invitation has expired" })).toBeVisible();
  await visitor.goto(fresh);
  await expect(visitor.getByRole("heading", { name: "Write for Vermunt" })).toBeVisible();
  await visitor.close();
});

test("withdrawing access closes the desk, and the stories stay", async () => {
  await admin.goto("/admin/writers");
  await admin.getByRole("button", { name: `Withdraw access: ${applicantName}` }).click();
  await expect(admin.getByRole("status")).toContainText(`${applicantName} can no longer write.`);

  await applicant.goto("/admin");
  await expect(applicant.getByText("Your access to the writer’s desk has been withdrawn")).toBeVisible();
  await applicant.goto("/stories");
  await expect(applicant.getByRole("link", { name: title, exact: true })).toBeVisible();
});
