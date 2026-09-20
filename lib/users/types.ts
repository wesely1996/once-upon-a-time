import type { ReaderSettings } from "@/lib/reader-settings/schema";

/** Admins approve writers and can edit every story; writers edit their own. */
export type Role = "reader" | "writer" | "admin";

/** How the account signs in. "demo" and "dev" are the built-in guest and test accounts. */
export type AccountProvider = "github" | "google" | "demo" | "dev";

/**
 * A request to write. Only "approved" grants writing; the admin decides.
 * "revoked" is access that was approved and later withdrawn. Declining removes
 * the request (the account is a plain reader again); "declined" only remains
 * on accounts from before that, and counts as no request.
 */
export type WriterAccessStatus = "pending" | "approved" | "declined" | "revoked";

export interface WriterAccess {
  status: WriterAccessStatus;
  requestedAt: string;
  decidedAt?: string;
  /** User id of the admin who decided. */
  decidedBy?: string;
}

export interface Subscription {
  plan: "premium";
  status: "active" | "trialing" | "past_due" | "canceled";
  /** "demo" marks the simulated membership used before payments exist. */
  provider: "stripe" | "demo";
  customerId: string;
  currentPeriodEnd: string;
}

/**
 * The public face of an account: its alias (a unique handle, the address of its
 * profile page), the name shown on it, and what the person wants to say about
 * themselves. Writers use it for their byline; readers may have one later.
 */
export interface Profile {
  /** Unique, lower case, url-safe: the profile lives at /profiles/<alias>. */
  alias: string;
  /** The name shown instead of the one the sign-in provider gave. */
  displayName: string;
  bio?: string;
  /** Uploaded portrait; the provider's picture is used when there is none. */
  image?: string;
  updatedAt: string;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  image?: string;
  /** The role when last seen; the live role is worked out on every request (lib/auth/roles.ts). */
  role: Role;
  provider?: AccountProvider;
  /** GitHub username, for GitHub accounts. */
  login?: string;
  /** Present once the account has asked to write. */
  writer?: WriterAccess;
  /** Set by the account holder themselves (see lib/users/profiles.ts). */
  profile?: Profile;
  /** Phase 5+: written by the payment webhook. */
  subscription?: Subscription | null;
  createdAt: string;
}

export type Entitlement = "read:premium" | "write:stories" | "edit:any-story" | "manage:writers";

/** Who is looking at a page. All gating decisions take a Viewer. */
export type Viewer =
  | { kind: "anonymous" }
  | { kind: "user"; user: User; entitlements: ReadonlySet<Entitlement> };

/** Implemented on Upstash Redis (lib/kv) in Phase 3; a SQL adapter can replace it later. */
export interface UserRepository {
  getById(id: string): Promise<User | null>;
  upsert(user: User): Promise<User>;
  /** Every account that has asked to write (whatever the answer), in no particular order. */
  listWriterAccounts(): Promise<User[]>;
  /** The secret in the admin's invite link for new writers; null until one is made. */
  getWriterInvite(): Promise<string | null>;
  setWriterInvite(token: string): Promise<void>;
  /** The account holding this alias, if any (aliases are unique, lower case). */
  getByAlias(alias: string): Promise<User | null>;
  /** Takes the alias for this account; false when another account already holds it. */
  claimAlias(alias: string, userId: string): Promise<boolean>;
  releaseAlias(alias: string): Promise<void>;
  getReaderSettings(userId: string): Promise<ReaderSettings | null>;
  saveReaderSettings(userId: string, settings: ReaderSettings): Promise<void>;
}
