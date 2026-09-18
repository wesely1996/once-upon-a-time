import type { Story } from "@/lib/content";
import type { Viewer } from "@/lib/users/types";

/**
 * The single place that decides whether a viewer gets a story's full body.
 * Everything else (pages, components, API) asks this function.
 */
export function canReadFull(story: Story, viewer: Viewer): boolean {
  if (story.access === "free") return true;
  if (viewer.kind === "anonymous") return false;
  return viewer.user.role === "writer" || viewer.entitlements.has("read:premium");
}
