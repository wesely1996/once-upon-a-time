import type { Story } from "@/lib/content";
import type { Viewer } from "@/lib/users/types";

/**
 * The single place that decides whether a viewer gets a story's full body.
 * Everything else (pages, components, API) asks this function.
 */
export function canReadFull(story: Story, viewer: Viewer): boolean {
  if (story.access === "free") return true;
  if (viewer.kind === "anonymous") return false;
  // "members": any account will do. "premium": a membership (or a writer's account).
  return story.access === "members" || viewer.entitlements.has("read:premium");
}

/**
 * Whether the viewer may edit, preview or restore a story: admins any story,
 * writers only their own. Stories without an author (from before authorship
 * was recorded) are the admin's to assign.
 */
export function canEditStory(story: Pick<Story, "authorId">, viewer: Viewer): boolean {
  if (viewer.kind !== "user") return false;
  if (viewer.entitlements.has("edit:any-story")) return true;
  return viewer.entitlements.has("write:stories") && Boolean(story.authorId) && story.authorId === viewer.user.id;
}
