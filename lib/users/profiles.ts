import type { Profile, User, UserRepository } from "./types";

/** 3–24 characters: letters, digits and single hyphens, starting and ending with a letter or digit. */
const ALIAS = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){1,22}[a-z0-9]$/;

/** Aliases that would collide with the site's own addresses or confuse readers. */
const RESERVED = new Set([
  "admin",
  "api",
  "auth",
  "join",
  "login",
  "logout",
  "map",
  "new",
  "profile",
  "profiles",
  "settings",
  "stories",
  "story",
  "timeline",
  "vermunt",
  "world",
  "writer",
  "writers",
]);

export const MAX_BIO = 600;
export const MAX_DISPLAY_NAME = 60;

export interface ProfileDraft {
  alias: string;
  displayName: string;
  bio?: string;
  /** A newly uploaded portrait; left out, the stored one is kept. */
  image?: string;
}

export type ProfileProblem = { field: "alias" | "displayName" | "bio"; message: string };

/** "  Ilse Marrow " → "ilse-marrow"-ish: what the reader typed, tidied, never rewritten silently. */
export function normalizeAlias(input: string): string {
  return input.trim().toLowerCase().replace(/^@/, "");
}

export function checkAlias(alias: string): ProfileProblem | null {
  if (!ALIAS.test(alias)) {
    return {
      field: "alias",
      message: "Use 3 to 24 letters, digits or hyphens, starting and ending with a letter or digit (no spaces).",
    };
  }
  if (RESERVED.has(alias)) return { field: "alias", message: "That alias is kept for the site itself. Choose another." };
  return null;
}

function checkDraft(draft: ProfileDraft): ProfileProblem | null {
  if (!draft.displayName.trim()) return { field: "displayName", message: "Readers need a name to put on your tales." };
  if (draft.displayName.length > MAX_DISPLAY_NAME) return { field: "displayName", message: `Keep the name under ${MAX_DISPLAY_NAME} characters.` };
  if ((draft.bio?.length ?? 0) > MAX_BIO) return { field: "bio", message: `Keep it under ${MAX_BIO} characters.` };
  return checkAlias(draft.alias);
}

export type SaveProfileResult = { ok: true; user: User } | { ok: false; problem: ProfileProblem };

/**
 * Saves an account's own profile. The alias is unique across accounts: it's
 * claimed before the profile is stored, and the previous one is given up only
 * once the new one is safely held.
 */
export async function saveProfile(
  repo: UserRepository,
  userId: string,
  draft: ProfileDraft,
  now = new Date(),
): Promise<SaveProfileResult> {
  const problem = checkDraft(draft);
  if (problem) return { ok: false, problem };

  const user = await repo.getById(userId);
  if (!user) return { ok: false, problem: { field: "alias", message: "Sign in again, then save." } };

  const previous = user.profile?.alias;
  if (draft.alias !== previous && !(await repo.claimAlias(draft.alias, userId))) {
    return { ok: false, problem: { field: "alias", message: "Another reader already writes under that alias. Choose another." } };
  }

  const profile: Profile = {
    alias: draft.alias,
    displayName: draft.displayName.trim(),
    bio: draft.bio?.trim() || undefined,
    image: draft.image ?? user.profile?.image,
    updatedAt: now.toISOString(),
  };
  const saved = await repo.upsert({ ...user, profile });
  if (previous && previous !== draft.alias) await repo.releaseAlias(previous);
  return { ok: true, user: saved };
}

/** What everyone may see of an account. */
export interface PublicProfile {
  id: string;
  alias?: string;
  name: string;
  bio?: string;
  image?: string;
  /** Whether this account may write stories right now. */
  writes: boolean;
}

export function publicProfileOf(user: User): PublicProfile {
  return {
    id: user.id,
    alias: user.profile?.alias,
    name: user.profile?.displayName || user.name || "A teller of tales",
    bio: user.profile?.bio,
    image: user.profile?.image ?? user.image,
    writes: user.writer?.status === "approved" || user.role === "admin",
  };
}
