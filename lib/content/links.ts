import type { Story, StoryLinkKind } from "./types";

export interface ResolvedLink {
  story: Story;
  kind: StoryLinkKind;
  note?: string;
}

const inverseKind: Record<StoryLinkKind, StoryLinkKind> = {
  sequel: "prequel",
  prequel: "sequel",
  related: "related",
  "same-characters": "same-characters",
  mentions: "mentions",
};

/**
 * Outgoing links as authored, plus backlinks computed from every other story.
 * A backlink is dropped when the story already links back explicitly, so a
 * sequel/prequel pair shows once. Targets missing from `stories` (drafts,
 * archived, deleted) are silently skipped.
 */
export function resolveStoryLinks(
  story: Story,
  stories: Story[],
): { outgoing: ResolvedLink[]; backlinks: ResolvedLink[] } {
  const byId = new Map(stories.map((s) => [s.id, s]));

  const outgoing = story.links.flatMap((link) => {
    const target = byId.get(link.targetId);
    return target && target.id !== story.id ? [{ story: target, kind: link.kind, note: link.note }] : [];
  });

  const linked = new Set(outgoing.map((l) => l.story.id));
  const backlinks = stories.flatMap((other) => {
    if (other.id === story.id || linked.has(other.id)) return [];
    const link = other.links.find((l) => l.targetId === story.id);
    return link ? [{ story: other, kind: inverseKind[link.kind] }] : [];
  });

  return { outgoing, backlinks };
}

/** Previous/next story in a list already sorted chronologically. */
export function chronologicalNeighbors(story: Story, sorted: Story[]) {
  const index = sorted.findIndex((s) => s.id === story.id);
  return {
    previous: index > 0 ? sorted[index - 1] : null,
    next: index >= 0 && index < sorted.length - 1 ? sorted[index + 1] : null,
  };
}

export const linkKindLabels: Record<StoryLinkKind, string> = {
  sequel: "Continues in",
  prequel: "Follows",
  related: "Related",
  "same-characters": "Same characters",
  mentions: "Mentioned",
};
