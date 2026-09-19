import { describe, expect, it } from "vitest";
import type { User, WriterAccessStatus } from "@/lib/users/types";
import { DEV_ADMIN_ID, DEV_WRITER_ID, effectiveRole, entitlementsFor, type RolePolicy } from "./roles";
import type { SessionPayload } from "./token";

const policy = (overrides: Partial<RolePolicy> = {}): RolePolicy => ({
  devAccountsAllowed: false,
  adminLogins: new Set(["wesely1996"]),
  ...overrides,
});
const session = (overrides: Partial<SessionPayload>): SessionPayload => ({
  userId: "github:1",
  role: "reader",
  name: "N",
  provider: "github",
  login: "someone",
  ...overrides,
});
const stored = (status?: WriterAccessStatus): User => ({
  id: "github:1",
  email: "",
  role: "reader",
  createdAt: "2026-01-01T00:00:00.000Z",
  writer: status ? { status, requestedAt: "2026-09-01T00:00:00.000Z" } : undefined,
});

describe("effectiveRole", () => {
  it("makes GitHub accounts on the admin list admins (case-insensitive)", () => {
    expect(effectiveRole(session({ login: "Wesely1996" }), null, policy())).toBe("admin");
    // The admin list is about GitHub usernames: a Google account can't claim one.
    expect(effectiveRole(session({ provider: "google", login: "wesely1996" }), null, policy())).toBe("reader");
  });

  it("makes writers only of accounts an admin approved", () => {
    expect(effectiveRole(session({}), stored("approved"), policy())).toBe("writer");
    expect(effectiveRole(session({ provider: "google" }), stored("approved"), policy())).toBe("writer");
    for (const status of ["pending", "declined", "revoked"] as const) {
      expect(effectiveRole(session({}), stored(status), policy())).toBe("reader");
    }
    expect(effectiveRole(session({}), stored(), policy())).toBe("reader");
  });

  it("ignores the role written into the session cookie", () => {
    expect(effectiveRole(session({ role: "admin" }), stored(), policy())).toBe("reader");
  });

  it("honours the test accounts only while they're allowed", () => {
    const dev = (userId: string) => session({ provider: "dev", userId, login: undefined });
    expect(effectiveRole(dev(DEV_WRITER_ID), null, policy({ devAccountsAllowed: true }))).toBe("writer");
    expect(effectiveRole(dev(DEV_ADMIN_ID), null, policy({ devAccountsAllowed: true }))).toBe("admin");
    expect(effectiveRole(dev("dev-applicant-1"), stored("approved"), policy({ devAccountsAllowed: true }))).toBe("writer");
    expect(effectiveRole(dev(DEV_ADMIN_ID), null, policy())).toBe("reader");
    expect(effectiveRole(dev("dev-applicant-1"), stored("approved"), policy())).toBe("reader");
  });

  it("never lets the guest accounts write", () => {
    expect(effectiveRole(session({ provider: "demo" }), stored("approved"), policy({ devAccountsAllowed: true }))).toBe("reader");
  });
});

describe("entitlementsFor", () => {
  const base: User = { id: "u", email: "u@x", role: "reader", createdAt: "2026-01-01T00:00:00.000Z" };
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const past = new Date(Date.now() - 86_400_000).toISOString();
  const sub = (status: "active" | "canceled", currentPeriodEnd: string) =>
    ({ plan: "premium", status, provider: "stripe", customerId: "c", currentPeriodEnd }) as const;

  it("gives admins everything, writers writing and premium reading, plain readers nothing", () => {
    expect(entitlementsFor({ ...base, role: "admin" })).toEqual(new Set(["write:stories", "read:premium", "edit:any-story", "manage:writers"]));
    expect(entitlementsFor({ ...base, role: "writer" })).toEqual(new Set(["write:stories", "read:premium"]));
    expect(entitlementsFor(base)).toEqual(new Set());
  });

  it("grants premium reading only for a live subscription", () => {
    expect(entitlementsFor({ ...base, subscription: sub("active", future) }).has("read:premium")).toBe(true);
    expect(entitlementsFor({ ...base, subscription: sub("active", past) }).has("read:premium")).toBe(false);
    expect(entitlementsFor({ ...base, subscription: sub("canceled", future) }).has("read:premium")).toBe(false);
  });
});
