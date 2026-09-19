"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { ulid } from "ulid";
import { readCoverImage } from "@/lib/admin/cover";
import { checkStoryMdx } from "@/lib/admin/mdx-check";
import { parseStoryForm, storyFormError, type StoryFormState } from "@/lib/admin/story-form";
import { authorOptions } from "@/lib/admin/authors";
import { canEditStory } from "@/lib/auth/policy";
import { assertWriter, getViewer } from "@/lib/auth/viewer";
import { contentTags } from "@/lib/content";
import type { CoverImage } from "@/lib/content/types";
import {
  CoversUnavailableError,
  StoryConflictError,
  StoryNotFoundError,
  StoryValidationError,
  type StoryDraft,
} from "@/lib/content/write";
import { getDeskContent, getStoryHistory, getStoryWriter, WriterUnavailableError } from "@/lib/content/backend";

/**
 * Creates or updates a story from the writer's form. Server Actions are public
 * endpoints, so the writer check happens here, not just in the admin layout.
 */
export async function saveStory(_: StoryFormState, formData: FormData): Promise<StoryFormState> {
  let me;
  try {
    me = await assertWriter();
  } catch {
    return storyFormError(formData, [], "Your writer session has ended. Sign in again in another tab, then save.");
  }

  const parsed = parseStoryForm(formData);
  if (!parsed.ok) return storyFormError(formData, parsed.errors);

  const mdxProblem = await checkStoryMdx(parsed.body);
  if (mdxProblem) return storyFormError(formData, [{ field: "body", message: mdxProblem }]);

  const isNew = !parsed.id;
  const id = parsed.id ?? ulid();

  // Writers save only their own stories; admins any, and they choose who a story is credited to.
  const viewer = await getViewer();
  if (!isNew) {
    const existing = await getDeskContent().stories.getById(id);
    if (existing && !canEditStory(existing, viewer)) {
      return storyFormError(formData, [], "This story belongs to another writer, so it can't be saved from your account.");
    }
  }
  let author: StoryDraft["author"] = isNew ? { id: me.id, name: me.name ?? "Writer" } : undefined;
  const requestedAuthor = String(formData.get("authorId") ?? "");
  if (me.role === "admin" && requestedAuthor) {
    author = (await authorOptions(me)).find((option) => option.id === requestedAuthor);
    if (!author) return storyFormError(formData, [{ field: "authorId", message: "Choose one of the approved writers." }]);
  }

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
    try {
      nextCover = { ...(await writer.saveCover(id, checked.image)), alt: cover.alt, credit: cover.credit };
    } catch (error) {
      if (error instanceof CoversUnavailableError) return storyFormError(formData, [{ field: "cover", message: error.message }]);
      throw error;
    }
  } else if (!cover.remove && cover.existing) {
    nextCover = { ...cover.existing, alt: cover.alt, credit: cover.credit };
  }

  const draft: StoryDraft = { ...parsed.draft, cover: nextCover, author };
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

/**
 * Makes an earlier version of a story the current one (its status stays as it
 * is). The version it replaces is kept in the history, so this can be undone.
 */
export async function restoreStoryVersion(formData: FormData): Promise<void> {
  await assertWriter();
  const id = String(formData.get("storyId") ?? "");
  const current = await getDeskContent().stories.getById(id);
  if (!current || !canEditStory(current, await getViewer())) redirect("/admin");
  const savedAt = String(formData.get("savedAt") ?? "");
  const expectedUpdatedAt = String(formData.get("expectedUpdatedAt") ?? "");
  const history = getStoryHistory();
  if (!history) redirect(`/admin/stories/${id}/edit`);

  let problem: string | undefined;
  try {
    await history.restore(id, savedAt, expectedUpdatedAt);
  } catch (error) {
    if (error instanceof StoryConflictError) problem = "conflict";
    else if (error instanceof StoryValidationError) problem = "invalid";
    else if (error instanceof StoryNotFoundError) problem = "missing";
    else throw error;
  }
  if (problem) redirect(`/admin/stories/${id}/edit?restore=${problem}`);

  updateTag(contentTags.stories);
  updateTag(contentTags.story(id));
  redirect(`/admin/stories/${id}/edit?saved=restored`);
}
