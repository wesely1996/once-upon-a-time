import type { MentionIndex, MentionTarget } from "@/lib/mdx/mentions";
import { listStories, listWorldEntries } from "./index";
import { worldEntryHref } from "./world";

/**
 * What @mentions can point at right now: every published world entry, and
 * every published story. Addresses are unique across the World, and a story
 * only takes one that no entry uses.
 */
export async function getMentionIndex(): Promise<MentionIndex> {
  const [entries, stories] = await Promise.all([listWorldEntries(), listStories()]);
  const index = new Map<string, MentionTarget>();
  for (const story of stories) {
    index.set(story.slug, { href: `/stories/${story.slug}`, label: story.title, kind: "story" });
  }
  // The World wins a clash: an entry's address is what writers type most.
  for (const entry of entries) {
    index.set(entry.slug, { href: worldEntryHref(entry), label: entry.name, kind: entry.kind });
  }
  return index;
}
