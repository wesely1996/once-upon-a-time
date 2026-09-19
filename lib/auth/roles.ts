import type { Entitlement, Role, User } from "@/lib/users/types";
import type { SessionPayload } from "./token";

/** Built-in test accounts (only while AUTH_ALLOW_DEV_WRITER=1, never on Vercel production). */
export const DEV_WRITER_ID = "dev-writer";
export const DEV_ADMIN_ID = "dev-admin";

export interface RolePolicy {
  /** The simulated test accounts are allowed (see devWriterAllowed). */
  devAccountsAllowed: boolean;
  /** GitHub usernames of admins (lower case). */
  adminLogins: Set<string>;
}

/**
 * The role a session actually has right now, worked out on every request:
 * - admin: a GitHub account on the admin list (the site owner);
 * - writer: an account whose request to write was approved by an admin;
 * - reader: everyone else, including the guest accounts.
 * Approving or withdrawing access, or editing the admin list, takes effect on
 * the next request, not when the session cookie expires. `stored` is the
 * account as saved, looked up by the session's (signed) user id.
 */
export function effectiveRole(session: SessionPayload, stored: User | null, policy: RolePolicy): Role {
  if (session.provider === "demo") return "reader";
  if (session.provider === "dev") {
    if (!policy.devAccountsAllowed) return "reader";
    if (session.userId === DEV_ADMIN_ID) return "admin";
    if (session.userId === DEV_WRITER_ID) return "writer";
  }
  if (session.provider === "github" && session.login && policy.adminLogins.has(session.login.toLowerCase())) return "admin";
  return stored?.writer?.status === "approved" ? "writer" : "reader";
}

export function entitlementsFor(user: User): Set<Entitlement> {
  const entitlements = new Set<Entitlement>();
  if (user.role === "writer" || user.role === "admin") {
    entitlements.add("write:stories");
    entitlements.add("read:premium");
  }
  if (user.role === "admin") {
    entitlements.add("edit:any-story");
    entitlements.add("manage:writers");
  }
  const sub = user.subscription;
  if (sub && (sub.status === "active" || sub.status === "trialing") && Date.parse(sub.currentPeriodEnd) > Date.now()) {
    entitlements.add("read:premium");
  }
  return entitlements;
}
