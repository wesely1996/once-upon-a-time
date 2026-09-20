import { describe, expect, it } from "vitest";
import { createMemoryUserRepository } from "./repository";
import { checkAlias, normalizeAlias, publicProfileOf, saveProfile } from "./profiles";
import type { User } from "./types";

const ada: User = { id: "google:1", email: "ada@example.com", name: "Ada Lovelace", role: "reader", provider: "google", createdAt: "2026-09-20T00:00:00.000Z" };
const bo: User = { id: "github:2", email: "", name: "Bo", role: "writer", provider: "github", login: "bo", createdAt: "2026-09-20T00:00:00.000Z" };

async function setup() {
  const repo = createMemoryUserRepository({ users: new Map(), settings: new Map() });
  await repo.upsert(ada);
  await repo.upsert(bo);
  return repo;
}

const draft = { alias: "ilse", displayName: "Ilse Marrow", bio: "Keeper of the lamps." };

describe("aliases", () => {
  it("tidies what was typed without rewriting it", () => {
    expect(normalizeAlias("  @Ilse-Marrow ")).toBe("ilse-marrow");
  });

  it("accepts plain handles and refuses the rest", () => {
    for (const good of ["ilse", "ilse-marrow", "a1b", "x".repeat(24)]) expect(checkAlias(good)).toBeNull();
    for (const bad of ["il", "-ilse", "ilse-", "ilse--marrow", "Ilse", "ilse marrow", "ilse.marrow", "x".repeat(25)]) {
      expect(checkAlias(bad)?.field).toBe("alias");
    }
  });

  it("keeps the site's own addresses free", () => {
    expect(checkAlias("settings")?.message).toMatch(/kept for the site/);
    expect(checkAlias("stories")?.message).toMatch(/kept for the site/);
  });
});

describe("saving a profile", () => {
  it("stores the name, alias and description, and claims the alias", async () => {
    const repo = await setup();
    const saved = await saveProfile(repo, ada.id, draft);

    expect(saved.ok).toBe(true);
    expect((await repo.getById(ada.id))?.profile).toMatchObject({ alias: "ilse", displayName: "Ilse Marrow", bio: "Keeper of the lamps." });
    expect((await repo.getByAlias("ilse"))?.id).toBe(ada.id);
  });

  it("won't take an alias another account holds", async () => {
    const repo = await setup();
    await saveProfile(repo, ada.id, draft);
    const clash = await saveProfile(repo, bo.id, { ...draft, displayName: "Bo" });

    expect(clash).toMatchObject({ ok: false, problem: { field: "alias" } });
    expect((await repo.getById(bo.id))?.profile).toBeUndefined();
    expect((await repo.getByAlias("ilse"))?.id).toBe(ada.id);
  });

  it("frees the old alias when it changes, and keeps the portrait", async () => {
    const repo = await setup();
    await saveProfile(repo, ada.id, { ...draft, image: "https://example.test/portraits/ada.webp" });
    await saveProfile(repo, ada.id, { ...draft, alias: "lamplighter" });

    expect(await repo.getByAlias("ilse")).toBeNull();
    expect((await repo.getByAlias("lamplighter"))?.id).toBe(ada.id);
    expect((await repo.getById(ada.id))?.profile?.image).toBe("https://example.test/portraits/ada.webp");
    // The freed alias can be taken by someone else.
    expect(await saveProfile(repo, bo.id, { ...draft, displayName: "Bo" })).toMatchObject({ ok: true });
  });

  it("refuses an empty name and an over-long description", async () => {
    const repo = await setup();
    expect(await saveProfile(repo, ada.id, { ...draft, displayName: "  " })).toMatchObject({ ok: false, problem: { field: "displayName" } });
    expect(await saveProfile(repo, ada.id, { ...draft, bio: "x".repeat(601) })).toMatchObject({ ok: false, problem: { field: "bio" } });
  });
});

describe("what readers see of an account", () => {
  it("prefers the profile, falls back to the sign-in name and picture", () => {
    expect(publicProfileOf({ ...ada, image: "https://example.test/google.png" })).toEqual({
      id: ada.id,
      alias: undefined,
      name: "Ada Lovelace",
      bio: undefined,
      image: "https://example.test/google.png",
      writes: false,
    });
    expect(
      publicProfileOf({
        ...bo,
        writer: { status: "approved", requestedAt: "2026-09-20T00:00:00.000Z" },
        profile: { alias: "bo", displayName: "Bo the Bard", bio: "Songs.", image: "https://example.test/bo.webp", updatedAt: "2026-09-20T00:00:00.000Z" },
      }),
    ).toMatchObject({ alias: "bo", name: "Bo the Bard", writes: true });
  });
});
