import type { ReaderSettings } from "@/lib/reader-settings/schema";

export type Role = "reader" | "writer";

export interface Subscription {
  plan: "premium";
  status: "active" | "trialing" | "past_due" | "canceled";
  /** "demo" marks the simulated membership used before payments exist. */
  provider: "stripe" | "demo";
  customerId: string;
  currentPeriodEnd: string;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  image?: string;
  role: Role;
  /** Phase 5+: written by the payment webhook. */
  subscription?: Subscription | null;
  createdAt: string;
}

export type Entitlement = "read:premium" | "write:stories";

/** Who is looking at a page. All gating decisions take a Viewer. */
export type Viewer =
  | { kind: "anonymous" }
  | { kind: "user"; user: User; entitlements: ReadonlySet<Entitlement> };

/** Implemented on Upstash Redis (lib/kv) in Phase 3; a SQL adapter can replace it later. */
export interface UserRepository {
  getById(id: string): Promise<User | null>;
  upsert(user: User): Promise<User>;
  getReaderSettings(userId: string): Promise<ReaderSettings | null>;
  saveReaderSettings(userId: string, settings: ReaderSettings): Promise<void>;
}
