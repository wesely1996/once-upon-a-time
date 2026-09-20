import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getUserRepository } from "./index";
import { publicProfileOf, type PublicProfile } from "./profiles";

/** Refreshed (updateTag) when an account saves its profile. */
export const profileTags = {
  profile: (userId: string) => `profile:${userId}`,
  alias: (alias: string) => `profile-alias:${alias}`,
};

/** The public profile of an account, for bylines and profile pages. */
export async function getProfile(userId: string): Promise<PublicProfile | null> {
  "use cache";
  cacheLife("max");
  cacheTag(profileTags.profile(userId));
  const user = await getUserRepository().getById(userId);
  return user ? publicProfileOf(user) : null;
}

export async function getProfileByAlias(alias: string): Promise<PublicProfile | null> {
  "use cache";
  cacheLife("max");
  cacheTag(profileTags.alias(alias));
  const user = await getUserRepository().getByAlias(alias);
  return user?.profile ? publicProfileOf(user) : null;
}
