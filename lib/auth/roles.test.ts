import { describe, expect, it } from "vitest";
import type { User } from "@/lib/users/types";
import { effectiveRole, entitlementsFor, type WriterPolicy } from "./roles";
import type { SessionPayload } from "./token";

const policy = (overrides: Partial<WriterPolicy> = {}): WriterPolicy => ({
  devWriterAllowed: false,
  writerLogins: new Set(["wesely1996"]),
  ...overrides,
});
const session = (overrides: Partial<SessionPayload>): SessionPayload => ({
  userId: "u",
  role: "writer",
  name: "N",
  provider: "github",
  login: "wesely1996",
  ...overrides,
});

describe("effectiveRole", () => {
  it("keeps readers as readers", () => {
    expect(effectiveRole(session({ role: "reader" }), policy())).toBe("reader");
  });

  it("honours GitHub writers only while they are on the allowlist (case-insensitive)", () => {
    expect(effectiveRole(session({ login: "Wesely1996" }), policy())).toBe("writer");
    expect(effectiveRole(session({ login: "someone-else" }), policy())).toBe("reader");
    expect(effectiveRole(session({ login: undefined }), policy())).toBe("reader");
  });

  it("honours simulated writers only while the dev flag is on", () => {
    expect(effectiveRole(session({ provider: "dev" }), policy({ devWriterAllowed: true }))).toBe("writer");
    expect(effectiveRole(session({ provider: "dev" }), policy())).toBe("reader");
  });

  it("never lets the demo reader account write", () => {
    expect(effectiveRole(session({ provider: "demo" }), policy({ devWriterAllowed: true }))).toBe("reader");
  });
});

describe("entitlementsFor", () => {
  const base: User = { id: "u", email: "u@x", role: "reader", createdAt: "2026-01-01T00:00:00.000Z" };
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const past = new Date(Date.now() - 86_400_000).toISOString();
  const sub = (status: "active" | "canceled", currentPeriodEnd: string) =>
    ({ plan: "premium", status, provider: "stripe", customerId: "c", currentPeriodEnd }) as const;

  it("gives writers everything and plain readers nothing", () => {
    expect(entitlementsFor({ ...base, role: "writer" })).toEqual(new Set(["write:stories", "read:premium"]));
    expect(entitlementsFor(base)).toEqual(new Set());
  });

  it("grants premium reading only for a live subscription", () => {
    expect(entitlementsFor({ ...base, subscription: sub("active", future) }).has("read:premium")).toBe(true);
    expect(entitlementsFor({ ...base, subscription: sub("active", past) }).has("read:premium")).toBe(false);
    expect(entitlementsFor({ ...base, subscription: sub("canceled", future) }).has("read:premium")).toBe(false);
  });
});
