import "server-only";
import { getUserRepository } from "@/lib/users";
import type { Role, Subscription, User } from "@/lib/users/types";
import { createSession } from "./session";
import type { SessionProvider } from "./token";

/** The shared demo reader: anyone can use it to try the reader experience. */
export const DEMO_READER = { id: "demo-reader", name: "Guest reader", email: "reader@demo.local" } as const;
/** Simulated writer for local development and tests (see devWriterAllowed). */
export const DEV_WRITER = { id: "dev-writer", name: "Test writer", email: "writer@dev.local" } as const;
/** Demo reader with a simulated membership (see demoMembershipEnabled). */
export const DEMO_MEMBER = { id: "demo-member", name: "Guest member", email: "member@demo.local" } as const;

interface SignInInput {
  id: string;
  name: string;
  email: string;
  image?: string;
  role: Role;
  provider: SessionProvider;
  login?: string;
  /** Replaces the stored membership (the demo member); otherwise the stored one is kept. */
  subscription?: Subscription | null;
}

/** Creates or refreshes the stored user, then issues the session cookie. */
export async function signIn(input: SignInInput): Promise<User> {
  const repo = getUserRepository();
  const existing = await repo.getById(input.id);
  const user: User = {
    ...existing,
    id: input.id,
    email: input.email || existing?.email || "",
    name: input.name,
    image: input.image ?? existing?.image,
    role: input.role,
    subscription: input.subscription !== undefined ? input.subscription : existing?.subscription,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  await repo.upsert(user);
  await createSession({ userId: user.id, role: user.role, name: user.name ?? "Reader", provider: input.provider, login: input.login });
  return user;
}
