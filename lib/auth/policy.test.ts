import { describe, expect, it } from "vitest";
import { makeStory } from "@/lib/content/test-fixtures";
import type { Entitlement, Role, Viewer } from "@/lib/users/types";
import { canEditStory, canReadFull } from "./policy";

const user = (role: Role, entitlements: Entitlement[] = []): Viewer => ({
  kind: "user",
  user: { id: "u1", email: "u@example.com", role, createdAt: "2026-01-01T00:00:00.000Z" },
  entitlements: new Set(entitlements),
});

describe("canReadFull", () => {
  const free = makeStory({ access: "free" });
  const premium = makeStory({ access: "premium" });

  it.each([
    ["anonymous", { kind: "anonymous" } as Viewer, true, false],
    ["reader", user("reader"), true, false],
    ["subscriber", user("reader", ["read:premium"]), true, true],
    ["writer", user("writer", ["write:stories", "read:premium"]), true, true],
  ])("%s → free: %s, premium: %s", (_, viewer, canFree, canPremium) => {
    expect(canReadFull(free, viewer)).toBe(canFree);
    expect(canReadFull(premium, viewer)).toBe(canPremium);
  });
});

describe("canEditStory", () => {
  const writer = user("writer", ["write:stories", "read:premium"]);
  const admin = user("admin", ["write:stories", "read:premium", "edit:any-story", "manage:writers"]);

  it("lets writers edit only their own stories", () => {
    expect(canEditStory(makeStory({ authorId: "u1" }), writer)).toBe(true);
    expect(canEditStory(makeStory({ authorId: "someone-else" }), writer)).toBe(false);
    expect(canEditStory(makeStory({ authorId: undefined }), writer)).toBe(false);
  });

  it("lets admins edit every story, including ones without an author", () => {
    expect(canEditStory(makeStory({ authorId: "someone-else" }), admin)).toBe(true);
    expect(canEditStory(makeStory({ authorId: undefined }), admin)).toBe(true);
  });

  it("never lets readers or visitors edit, even their own old stories", () => {
    expect(canEditStory(makeStory({ authorId: "u1" }), user("reader"))).toBe(false);
    expect(canEditStory(makeStory({ authorId: "u1" }), { kind: "anonymous" })).toBe(false);
  });
});

describe("canReadFull, by access level", () => {
  const member = user("reader", ["read:premium"]);
  const reader = user("reader");
  const visitor: Viewer = { kind: "anonymous" };

  it("opens members' stories to any account, but not to visitors", () => {
    const story = makeStory({ access: "members" });
    expect(canReadFull(story, visitor)).toBe(false);
    expect(canReadFull(story, reader)).toBe(true);
    expect(canReadFull(story, member)).toBe(true);
  });

  it("still keeps premium stories for members and writers", () => {
    const story = makeStory({ access: "premium" });
    expect(canReadFull(story, reader)).toBe(false);
    expect(canReadFull(story, member)).toBe(true);
    expect(canReadFull(story, user("writer", ["write:stories", "read:premium"]))).toBe(true);
  });
});
