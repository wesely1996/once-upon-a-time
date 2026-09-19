import { describe, expect, it } from "vitest";
import { effectiveRole, entitlementsFor, type RolePolicy } from "@/lib/auth/roles";
import type { SessionPayload } from "@/lib/auth/token";
import { createMemoryUserRepository } from "./repository";
import type { User } from "./types";
import {
  currentWriterInvite,
  decideWriterAccess,
  isWriterInvite,
  listWriterAccounts,
  replaceWriterInvite,
  requestWriterAccess,
} from "./writer-access";

const policy: RolePolicy = { devAccountsAllowed: false, adminLogins: new Set(["wesely1996"]) };
const googleUser: User = { id: "google:1", email: "ada@example.com", name: "Ada", role: "reader", provider: "google", createdAt: "2026-09-19T00:00:00.000Z" };
const guest: User = { id: "demo-reader", email: "reader@demo.local", name: "Guest reader", role: "reader", provider: "demo", createdAt: "2026-09-19T00:00:00.000Z" };

function setup() {
  const repo = createMemoryUserRepository({ users: new Map(), settings: new Map() });
  return { repo, ready: Promise.all([repo.upsert(googleUser), repo.upsert(guest)]) };
}

/** What a signed-in account can actually do, worked out as on a real request. */
async function accessOf(repo: ReturnType<typeof setup>["repo"], user: User) {
  const stored = await repo.getById(user.id);
  const session: SessionPayload = { userId: user.id, role: "reader", name: user.name ?? "", provider: user.provider as SessionPayload["provider"] };
  const role = effectiveRole(session, stored, policy);
  return { role, entitlements: [...entitlementsFor({ ...user, role })].sort() };
}

describe("writer access", () => {
  it("leaves an account waiting for approval with exactly the guest reader's access", async () => {
    const { repo, ready } = setup();
    await ready;
    expect(await requestWriterAccess(repo, googleUser.id)).toBe("pending");
    expect(await accessOf(repo, googleUser)).toEqual(await accessOf(repo, guest));
    expect(await accessOf(repo, guest)).toEqual({ role: "reader", entitlements: [] });
  });

  it("turns a declined account back into a plain reader, who may ask again", async () => {
    const { repo, ready } = setup();
    await ready;
    await requestWriterAccess(repo, googleUser.id);
    await decideWriterAccess(repo, googleUser.id, "declined", "github:admin");

    const declined = await repo.getById(googleUser.id);
    expect(declined?.writer).toBeUndefined();
    expect(declined?.role).toBe("reader");
    expect(await listWriterAccounts(repo)).toEqual([]);
    expect(await accessOf(repo, googleUser)).toEqual(await accessOf(repo, guest));

    expect(await requestWriterAccess(repo, googleUser.id)).toBe("pending");
    expect((await listWriterAccounts(repo)).map((u) => u.writer?.status)).toEqual(["pending"]);
  });

  it("makes approved accounts writers, and keeps withdrawn ones on record", async () => {
    const { repo, ready } = setup();
    await ready;
    await requestWriterAccess(repo, googleUser.id);
    await decideWriterAccess(repo, googleUser.id, "approved", "github:admin");
    expect((await accessOf(repo, googleUser)).role).toBe("writer");
    // Asking again changes nothing for an approved writer.
    expect(await requestWriterAccess(repo, googleUser.id)).toBe("approved");

    await decideWriterAccess(repo, googleUser.id, "revoked", "github:admin");
    expect((await accessOf(repo, googleUser)).role).toBe("reader");
    expect(await requestWriterAccess(repo, googleUser.id)).toBe("revoked");
    expect((await listWriterAccounts(repo)).map((u) => u.writer?.status)).toEqual(["revoked"]);
  });

  it("treats a request declined before this change as no request", async () => {
    const { repo, ready } = setup();
    await ready;
    await repo.upsert({ ...googleUser, writer: { status: "declined", requestedAt: "2026-09-19T10:00:00.000Z" } });
    expect(await listWriterAccounts(repo)).toEqual([]);
    expect(await requestWriterAccess(repo, googleUser.id)).toBe("pending");
  });

  it("never files requests for the shared guest accounts", async () => {
    const { repo, ready } = setup();
    await ready;
    expect(await requestWriterAccess(repo, guest.id)).toBeNull();
    expect((await repo.getById(guest.id))?.writer).toBeUndefined();
  });
});

describe("the writer invite link", () => {
  it("keeps one link until the admin makes a new one, which retires the old", async () => {
    const { repo } = setup();
    const first = await currentWriterInvite(repo);
    expect(first).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(await currentWriterInvite(repo)).toBe(first);
    expect(await isWriterInvite(repo, first)).toBe(true);

    const second = await replaceWriterInvite(repo);
    expect(second).not.toBe(first);
    expect(await isWriterInvite(repo, second)).toBe(true);
    expect(await isWriterInvite(repo, first)).toBe(false);
  });

  it("accepts nothing before a link exists, and nothing but the exact secret", async () => {
    const { repo } = setup();
    expect(await isWriterInvite(repo, "anything")).toBe(false);
    const token = await currentWriterInvite(repo);
    for (const wrong of [undefined, null, "", token.slice(1), `${token}x`, token.toUpperCase()]) {
      expect(await isWriterInvite(repo, wrong)).toBe(false);
    }
  });
});
