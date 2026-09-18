import type { Entitlement, Role, User } from "@/lib/users/types";
import type { SessionPayload } from "./token";

export interface WriterPolicy {
  devWriterAllowed: boolean;
  writerLogins: Set<string>;
}

/**
 * The role a session actually has right now. A writer session is only honoured
 * while its source still grants it: the dev flag for simulated writers, the
 * allowlist for GitHub writers. Removing someone from the allowlist takes
 * effect on their next request, not when their cookie expires.
 */
export function effectiveRole(session: SessionPayload, policy: WriterPolicy): Role {
  if (session.role !== "writer") return "reader";
  if (session.provider === "dev") return policy.devWriterAllowed ? "writer" : "reader";
  if (session.provider === "github") {
    return session.login && policy.writerLogins.has(session.login.toLowerCase()) ? "writer" : "reader";
  }
  return "reader";
}

export function entitlementsFor(user: User): Set<Entitlement> {
  const entitlements = new Set<Entitlement>();
  if (user.role === "writer") {
    entitlements.add("write:stories");
    entitlements.add("read:premium");
  }
  const sub = user.subscription;
  if (sub && (sub.status === "active" || sub.status === "trialing") && Date.parse(sub.currentPeriodEnd) > Date.now()) {
    entitlements.add("read:premium");
  }
  return entitlements;
}
