"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/viewer";
import { getImageStore } from "@/lib/images/store";
import { readImageUpload } from "@/lib/images/upload";
import { getUserRepository } from "@/lib/users";
import type { ProfileFormState } from "@/lib/users/profile-form";
import { normalizeAlias, saveProfile } from "@/lib/users/profiles";
import { profileTags } from "@/lib/users/public";

const fail = (values: Record<string, string>, message: string, field?: string): ProfileFormState => ({
  status: "error",
  message,
  field,
  values,
});

/** Saves the signed-in account's own profile: alias, name, description and portrait. */
export async function saveOwnProfile(_: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const viewer = await getViewer();
  if (viewer.kind === "anonymous") redirect("/login?next=%2Fsettings%2Fprofile");

  const alias = normalizeAlias(String(formData.get("alias") ?? ""));
  const displayName = String(formData.get("displayName") ?? "");
  const bio = String(formData.get("bio") ?? "");
  const values = { alias, displayName, bio };

  let image: string | undefined;
  const upload = formData.get("portrait");
  if (upload instanceof File && upload.size > 0) {
    const checked = await readImageUpload(upload, { what: "portrait", minSize: 96 });
    if (!checked.ok) return fail(values, checked.message, "portrait");
    const store = getImageStore("portraits");
    if (!store) return fail(values, "Portraits can't be saved here yet: connect a Vercel Blob store to the project.", "portrait");
    image = (await store.save(viewer.user.id, checked.image)).src;
  }

  const previousAlias = viewer.user.profile?.alias;
  const saved = await saveProfile(getUserRepository(), viewer.user.id, { alias, displayName, bio, image });
  if (!saved.ok) return fail(values, saved.problem.message, saved.problem.field);

  // Bylines, profile pages and anything else showing this account.
  updateTag(profileTags.profile(viewer.user.id));
  updateTag(profileTags.alias(alias));
  if (previousAlias && previousAlias !== alias) updateTag(profileTags.alias(previousAlias));
  redirect(`/settings/profile?saved=1`);
}
