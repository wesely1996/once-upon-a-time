"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { ulid } from "ulid";
import { readCoverImage } from "@/lib/admin/cover";
import { checkStoryMdx } from "@/lib/admin/mdx-check";
import { parseStoryForm, storyFormError, type StoryFormState } from "@/lib/admin/story-form";
import { assertWriter } from "@/lib/auth/viewer";
import { contentTags } from "@/lib/content";
import type { CoverImage } from "@/lib/content/types";
import { StoryConflictError, StoryNotFoundError, StoryValidationError, type StoryDraft } from "@/lib/content/write";
import { getStoryWriter, WriterUnavailableError } from "@/lib/content/backend";

/**
 * Creates or updates a story from the writer's form. Server Actions are public
 * endpoints, so the writer check happens here, not just in the admin layout.
 */
export async function saveStory(_: StoryFormState, formData: FormData): Promise<StoryFormState> {
  try {
    await assertWriter();
  } catch {
    return storyFormError(formData, [], "Your writer session has ended. Sign in again in another tab, then save.");
  }

  const parsed = parseStoryForm(formData);
  if (!parsed.ok) return storyFormError(formData, parsed.errors);

  const mdxProblem = await checkStoryMdx(parsed.body);
  if (mdxProblem) return storyFormError(formData, [{ field: "body", message: mdxProblem }]);

  const isNew = !parsed.id;
  const id = parsed.id ?? ulid();

  let writer;
  try {
    writer = getStoryWriter();
  } catch (error) {
    if (error instanceof WriterUnavailableError) return storyFormError(formData, [], error.message);
    throw error;
  }

  // Cover: keep, replace, or remove. Alt text is required whenever there is one.
  const { cover } = parsed;
  const keepsCover = Boolean(cover.file) || (!cover.remove && cover.existing);
  if (keepsCover && !cover.alt) {
    return storyFormError(formData, [{ field: "coverAlt", message: "Describe the cover for readers who can't see it." }]);
  }
  let nextCover: CoverImage | undefined;
  if (cover.file) {
    const checked = await readCoverImage(cover.file);
    if (!checked.ok) return storyFormError(formData, [{ field: "cover", message: checked.message }]);
    nextCover = { ...(await writer.saveCover(id, checked.image)), alt: cover.alt, credit: cover.credit };
  } else if (!cover.remove && cover.existing) {
    nextCover = { ...cover.existing, alt: cover.alt, credit: cover.credit };
  }

  const draft: StoryDraft = { ...parsed.draft, cover: nextCover };
  try {
    if (isNew) await writer.create(id, draft, parsed.body);
    else await writer.update(id, draft, parsed.body, parsed.expectedUpdatedAt ?? "");
  } catch (error) {
    if (error instanceof StoryValidationError) return storyFormError(formData, error.errors);
    if (error instanceof StoryConflictError || error instanceof StoryNotFoundError) {
      return storyFormError(formData, [], error.message);
    }
    throw error;
  }

  // Read-your-own-writes: the library, story page and admin list show the change at once.
  updateTag(contentTags.stories);
  updateTag(contentTags.story(id));
  redirect(`/admin/stories/${id}/edit?saved=${isNew ? "created" : "updated"}`);
}
