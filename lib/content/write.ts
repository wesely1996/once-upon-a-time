import { deriveStoryStats } from "./derive";
import { formatEraSpan } from "./stats";
import { storySchema } from "./schema";
import type { AccessLevel, CoverImage, Region, Story, StoryLink, StoryStatus, Timeline, TimelinePosition } from "./types";

/** What a writer edits. Everything else on a Story is identity, timestamps or derived. */
export interface StoryDraft {
  slug: string;
  title: string;
  subtitle?: string;
  /** Blank = derived from the body's first paragraph. */
  excerpt?: string;
  cover?: CoverImage;
  timeline: TimelinePosition;
  regionId: string;
  links: StoryLink[];
  tags?: string[];
  access: AccessLevel;
  teaserParagraphs?: number;
  status: StoryStatus;
  /** Who the story belongs to. Left out, a saved story keeps its author. */
  author?: { id: string; name: string };
}

export interface FieldError {
  /** Form field the message belongs to ("slug", "timeline.year", "links", "form", …). */
  field: string;
  message: string;
}

export class StoryValidationError extends Error {
  constructor(readonly errors: FieldError[]) {
    super(errors.map((e) => `${e.field}: ${e.message}`).join("; "));
  }
}

/** Someone else saved the story after this form was opened. */
export class StoryConflictError extends Error {
  constructor() {
    super("This story was changed somewhere else after you opened it. Reload to see the latest version.");
  }
}

/** No place to keep cover images in this environment (e.g. no Vercel Blob store connected). */
export class CoversUnavailableError extends Error {
  constructor() {
    super("Cover images can't be saved here yet: connect a Vercel Blob store to the project.");
  }
}

export class StoryNotFoundError extends Error {
  constructor(id: string) {
    super(`No story with id ${id}.`);
  }
}

/** "The Last Lamp of Varrow!" → "the-last-lamp-of-varrow" */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    // Strip the combining accents NFKD split off ("É" → "E" + U+0301).
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96)
    .replace(/-+$/, "");
}

/** First paragraph as plain text, cut at a word boundary. */
export function deriveExcerpt(body: string, maxLength = 220): string {
  const first =
    body
      .replace(/\r\n/g, "\n")
      .split(/\n\s*\n/)
      .map((block) => block.trim())
      .find((block) => block && !block.startsWith("import ") && !block.startsWith("export ") && !block.startsWith("<")) ?? "";
  const plain = first
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLength) return plain;
  const cut = plain.slice(0, maxLength);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : maxLength).replace(/[,;:.\s]+$/, "")}…`;
}

/**
 * Draft + body → a complete Story: identity and timestamps, derived stats and
 * excerpt, and a publish date the first time it's published.
 */
export function buildStory({
  id,
  draft,
  body,
  now,
  existing,
}: {
  id: string;
  draft: StoryDraft;
  body: string;
  now: string;
  existing?: Story;
}): Story {
  const stats = deriveStoryStats(body);
  const story: Story = {
    id,
    slug: draft.slug,
    title: draft.title.trim(),
    subtitle: draft.subtitle?.trim() || undefined,
    excerpt: draft.excerpt?.trim() || deriveExcerpt(body),
    cover: draft.cover,
    timeline: {
      eraId: draft.timeline.eraId,
      year: draft.timeline.year,
      order: draft.timeline.order,
      label: draft.timeline.label?.trim() || undefined,
    },
    regionId: draft.regionId,
    links: draft.links,
    tags: draft.tags?.length ? draft.tags : undefined,
    access: draft.access,
    teaserParagraphs: draft.access === "premium" ? draft.teaserParagraphs : undefined,
    status: draft.status,
    authorId: draft.author?.id ?? existing?.authorId,
    authorName: draft.author?.name || existing?.authorName,
    publishedAt: existing?.publishedAt ?? (draft.status === "published" ? now : undefined),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    ...stats,
  };
  // Drop undefined keys so the JSON stays tidy.
  return JSON.parse(JSON.stringify(story)) as Story;
}

/** The editable part of a saved story (the inverse of buildStory, minus derived fields). */
export function draftFromStory(story: Story): StoryDraft {
  return {
    slug: story.slug,
    title: story.title,
    subtitle: story.subtitle,
    excerpt: story.excerpt,
    cover: story.cover,
    timeline: story.timeline,
    regionId: story.regionId,
    links: story.links,
    tags: story.tags,
    access: story.access,
    teaserParagraphs: story.teaserParagraphs,
    status: story.status,
    author: story.authorId ? { id: story.authorId, name: story.authorName ?? "" } : undefined,
  };
}

/**
 * Everything that must hold before a story is written: its own schema, plus
 * references to the rest of the world (unique slug, known region and era, a
 * year inside its era, links to real stories).
 */
export function checkStory(story: Story, world: { stories: Story[]; regions: Region[]; timeline: Timeline }): FieldError[] {
  const errors: FieldError[] = [];
  const parsed = storySchema.safeParse(story);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push({ field: issue.path.slice(0, 2).join(".") || "form", message: issue.message });
    }
  }

  const others = world.stories.filter((s) => s.id !== story.id);
  if (others.some((s) => s.slug === story.slug)) {
    errors.push({ field: "slug", message: "Another story already uses this address. Choose a different one." });
  }
  if (!world.regions.some((r) => r.id === story.regionId)) {
    errors.push({ field: "regionId", message: "Choose a region." });
  }
  const era = world.timeline.eras.find((e) => e.id === story.timeline.eraId);
  if (!era) {
    errors.push({ field: "timeline.eraId", message: "Choose an era." });
  } else if (story.timeline.year < era.startYear || (era.endYear !== null && story.timeline.year > era.endYear)) {
    errors.push({
      field: "timeline.year",
      message: `${era.name} runs from ${formatEraSpan(era, world.timeline)}. Pick a year in that range or another era.`,
    });
  }

  const seen = new Set<string>();
  for (const link of story.links) {
    if (link.targetId === story.id) errors.push({ field: "links", message: "A story can't link to itself." });
    else if (!others.some((s) => s.id === link.targetId)) errors.push({ field: "links", message: "A linked story no longer exists." });
    else if (seen.has(link.targetId)) errors.push({ field: "links", message: "Each story can only be linked once." });
    seen.add(link.targetId);
  }
  return errors;
}
