import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getUserRepository } from "@/lib/users";
import type { User, Viewer } from "@/lib/users/types";
import { adminGithubLogins, devWriterAllowed } from "./config";
import { effectiveRole, entitlementsFor, type RolePolicy } from "./roles";
import { readSession } from "./session";

export const ANONYMOUS: Viewer = { kind: "anonymous" };

/**
 * The current viewer, from the session cookie. Reads cookies, so callers must
 * sit inside <Suspense> (or a route allowed to block). Deduplicated per request.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  const session = await readSession();
  if (!session) return ANONYMOUS;

  const stored = await getUserRepository()
    .getById(session.userId)
    .catch(() => null);
  const role = effectiveRole(session, stored, rolePolicy());
  const user: User = {
    ...(stored ?? { id: session.userId, email: "", createdAt: new Date(0).toISOString() }),
    name: stored?.name ?? session.name,
    role,
  };
  return { kind: "user", user, entitlements: entitlementsFor(user) };
});

export function rolePolicy(): RolePolicy {
  return { devAccountsAllowed: devWriterAllowed(), adminLogins: adminGithubLogins() };
}

/** For pages: the writer, or a redirect to sign in. Returns null for signed-in non-writers. */
export async function getWriterOrRedirect(returnTo: string): Promise<User | null> {
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return viewer.entitlements.has("write:stories") ? viewer.user : null;
}

/** For Server Actions: throws unless the caller is an admin. */
export async function assertAdmin(): Promise<User> {
  const viewer = await getViewer();
  if (viewer.kind !== "user" || !viewer.entitlements.has("manage:writers")) {
    throw new Error("Only the site's admin can do this.");
  }
  return viewer.user;
}

/** For Server Actions and route handlers: throws unless the caller may write. */
export async function assertWriter(): Promise<User> {
  const viewer = await getViewer();
  if (viewer.kind !== "user" || !viewer.entitlements.has("write:stories")) {
    throw new Error("Only writers can do this. Sign in with a writer account.");
  }
  return viewer.user;
}
