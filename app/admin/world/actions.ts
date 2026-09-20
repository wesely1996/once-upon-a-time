"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { ulid } from "ulid";
import { readImageUpload } from "@/lib/images/upload";
import { parseWorldForm, worldFormError, type WorldFormState } from "@/lib/admin/world-form";
import { canEditStory } from "@/lib/auth/policy";
import { assertWriter, getViewer } from "@/lib/auth/viewer";
import { contentTags } from "@/lib/content";
import { getDeskContent, getWorldEntryWriter, WriterUnavailableError } from "@/lib/content/backend";
import type { CoverImage } from "@/lib/content/types";
import type { WorldEntryDraft } from "@/lib/content/world";
import { CoversUnavailableError, StoryConflictError, StoryNotFoundError, StoryValidationError } from "@/lib/content/write";

/**
 * Creates or updates a character, place or whatever the World holds next.
 * Server Actions are public endpoints, so the writer check happens here.
 */
export async function saveWorldEntry(_: WorldFormState, formData: FormData): Promise<WorldFormState> {
  let me;
  try {
    me = await assertWriter();
  } catch {
    return worldFormError(formData, [], "Your writer session has ended. Sign in again in another tab, then save.");
  }

  const parsed = parseWorldForm(formData);
  if (!parsed.ok) return worldFormError(formData, parsed.errors);

  const isNew = !parsed.id;
  const id = parsed.id ?? ulid();

  // Writers keep to their own entries; admins may edit any.
  const viewer = await getViewer();
  if (!isNew) {
    const existing = await getDeskContent().entries.getById(id);
    if (existing && !canEditStory(existing, viewer)) {
      return worldFormError(formData, [], "This entry belongs to another writer, so it can't be saved from your account.");
    }
  }

  let writer;
  try {
    writer = getWorldEntryWriter();
  } catch (error) {
    if (error instanceof WriterUnavailableError) return worldFormError(formData, [], error.message);
    throw error;
  }

  // Picture: keep, replace, or remove. Alt text is required whenever there is one.
  const { image } = parsed;
  const keepsImage = Boolean(image.file) || (!image.remove && image.existing);
  if (keepsImage && !image.alt) {
    return worldFormError(formData, [{ field: "imageAlt", message: "Describe the picture for readers who can't see it." }]);
  }
  let nextImage: CoverImage | undefined;
  if (image.file) {
    const checked = await readImageUpload(image.file, { what: "picture" });
    if (!checked.ok) return worldFormError(formData, [{ field: "image", message: checked.message }]);
    try {
      nextImage = { ...(await writer.saveImage(id, checked.image)), alt: image.alt, credit: image.credit };
    } catch (error) {
      if (error instanceof CoversUnavailableError) return worldFormError(formData, [{ field: "image", message: error.message }]);
      throw error;
    }
  } else if (!image.remove && image.existing) {
    nextImage = { ...image.existing, alt: image.alt, credit: image.credit };
  }

  const draft: WorldEntryDraft = {
    ...parsed.draft,
    image: nextImage,
    author: isNew ? { id: me.id, name: me.name ?? "Writer" } : undefined,
  };
  try {
    if (isNew) await writer.create(id, draft, parsed.body);
    else await writer.update(id, draft, parsed.body, parsed.expectedUpdatedAt ?? "");
  } catch (error) {
    if (error instanceof StoryValidationError) return worldFormError(formData, error.errors);
    if (error instanceof StoryConflictError || error instanceof StoryNotFoundError) {
      return worldFormError(formData, [], error.message);
    }
    throw error;
  }

  // Read-your-own-writes: the World, its lists and this entry all show the change at once.
  updateTag(contentTags.entries);
  updateTag(contentTags.entry(id));
  redirect(`/admin/world/${id}/edit?saved=${isNew ? "created" : "updated"}`);
}
