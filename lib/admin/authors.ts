import "server-only";
import { canEditStory } from "@/lib/auth/policy";
import { listWriterAccounts } from "@/lib/auth/writers";
import type { Story } from "@/lib/content";
import type { User, Viewer } from "@/lib/users/types";

export interface AuthorOption {
  id: string;
  name: string;
}

/** Who an admin can credit a story to: themselves and every approved writer. */
export async function authorOptions(admin: User): Promise<AuthorOption[]> {
  const writers = (await listWriterAccounts()).filter((u) => u.writer?.status === "approved" && u.id !== admin.id);
  return [
    { id: admin.id, name: admin.name ?? "Admin" },
    ...writers.map((u) => ({ id: u.id, name: u.name ?? u.email ?? u.id })).sort((a, b) => a.name.localeCompare(b.name)),
  ];
}

/** Stories a writer can link to: their own, and anything published. Admins can link any story. */
export function linkableStories(stories: Story[], viewer: Viewer) {
  return stories
    .filter((story) => story.status === "published" || canEditStory(story, viewer))
    .map(({ id, title, status }) => ({ id, title, status }));
}
