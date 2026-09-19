import "server-only";
import { getUserRepository } from "@/lib/users";
import type { Subscription, User } from "@/lib/users/types";
import { DEV_ADMIN_ID, DEV_WRITER_ID, effectiveRole } from "./roles";
import { createSession } from "./session";
import type { SessionProvider } from "./token";
import { rolePolicy } from "./viewer";

/** The shared demo reader: anyone can use it to try the reader experience. */
export const DEMO_READER = { id: "demo-reader", name: "Guest reader", email: "reader@demo.local" } as const;
/** Simulated accounts for local development and tests (see devWriterAllowed). */
export const DEV_WRITER = { id: DEV_WRITER_ID, name: "Test writer", email: "writer@dev.local" } as const;
export const DEV_ADMIN = { id: DEV_ADMIN_ID, name: "Test admin", email: "admin@dev.local" } as const;
/** Demo reader with a simulated membership (see demoMembershipEnabled). */
export const DEMO_MEMBER = { id: "demo-member", name: "Guest member", email: "member@demo.local" } as const;

interface SignInInput {
  id: string;
  name: string;
  email: string;
  image?: string;
  provider: SessionProvider;
  login?: string;
  /** Replaces the stored membership (the demo member); otherwise the stored one is kept. */
  subscription?: Subscription | null;
}

/**
 * Creates or refreshes the stored account, then issues the session cookie.
 * Returns the account with its current role (admin, approved writer or reader).
 */
export async function signIn(input: SignInInput): Promise<User> {
  const repo = getUserRepository();
  const existing = await repo.getById(input.id);
  const session = { userId: input.id, role: "reader" as const, name: input.name, provider: input.provider, login: input.login };
  const user: User = {
    ...existing,
    id: input.id,
    email: input.email || existing?.email || "",
    name: input.name,
    image: input.image ?? existing?.image,
    provider: input.provider,
    login: input.login ?? existing?.login,
    role: effectiveRole(session, existing, rolePolicy()),
    subscription: input.subscription !== undefined ? input.subscription : existing?.subscription,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  await repo.upsert(user);
  await createSession({ ...session, role: user.role, name: user.name ?? "Reader" });
  return user;
}
