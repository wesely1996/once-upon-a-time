import type { Route } from "next";
import { worldEntrySchema } from "./schema";
import type { Region, WorldEntry, WorldEntryKind } from "./types";
import type { FieldError } from "./write";

/** What a writer fills in for a character, a place, or whatever the World holds next. */
export interface WorldEntryDraft {
  kind: WorldEntryKind;
  slug: string;
  name: string;
  summary?: string;
  image?: WorldEntry["image"];
  regionId?: string;
  tags?: string[];
  status: WorldEntry["status"];
  /** Who the entry belongs to. Left out, a saved entry keeps its author. */
  author?: { id: string; name: string };
}

/** The tabs of /world, in order, with the words used around the site. */
export const WORLD_KINDS = [
  { kind: "character", path: "characters", title: "Characters", one: "character", many: "characters" },
  { kind: "location", path: "locations", title: "Locations", one: "location", many: "locations" },
] as const satisfies readonly { kind: WorldEntryKind; path: string; title: string; one: string; many: string }[];

export type WorldKindInfo = (typeof WORLD_KINDS)[number];

export function worldKindByPath(path: string): WorldKindInfo | undefined {
  return WORLD_KINDS.find((k) => k.path === path);
}

export function worldKindOf(kind: WorldEntryKind): WorldKindInfo {
  return WORLD_KINDS.find((k) => k.kind === kind) ?? WORLD_KINDS[0];
}

/** Where an entry lives on the site. */
export function worldEntryHref(entry: Pick<WorldEntry, "kind" | "slug">): Route {
  return `/world/${worldKindOf(entry.kind).path}/${entry.slug}` as Route;
}

/** Draft + body → a complete entry: identity, timestamps and the author it keeps. */
export function buildWorldEntry({
  id,
  draft,
  now,
  existing,
}: {
  id: string;
  draft: WorldEntryDraft;
  now: string;
  existing?: WorldEntry;
}): WorldEntry {
  const entry: WorldEntry = {
    id,
    kind: draft.kind,
    slug: draft.slug,
    name: draft.name.trim(),
    summary: draft.summary?.trim() || undefined,
    image: draft.image,
    regionId: draft.regionId || undefined,
    tags: draft.tags?.length ? draft.tags : undefined,
    status: draft.status,
    authorId: draft.author?.id ?? existing?.authorId,
    authorName: draft.author?.name || existing?.authorName,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  // Drop undefined keys so the JSON stays tidy.
  return JSON.parse(JSON.stringify(entry)) as WorldEntry;
}

/** The editable part of a saved entry. */
export function draftFromWorldEntry(entry: WorldEntry): WorldEntryDraft {
  return {
    kind: entry.kind,
    slug: entry.slug,
    name: entry.name,
    summary: entry.summary,
    image: entry.image,
    regionId: entry.regionId,
    tags: entry.tags,
    status: entry.status,
    author: entry.authorId ? { id: entry.authorId, name: entry.authorName ?? "" } : undefined,
  };
}

/**
 * Everything that must hold before an entry is written: its own schema, a slug
 * no other entry uses (so an @mention names one thing), and a region that exists.
 */
export function checkWorldEntry(entry: WorldEntry, world: { entries: WorldEntry[]; regions: Region[] }): FieldError[] {
  const errors: FieldError[] = [];
  const parsed = worldEntrySchema.safeParse(entry);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push({ field: issue.path.slice(0, 2).join(".") || "form", message: issue.message });
    }
  }

  const others = world.entries.filter((e) => e.id !== entry.id);
  if (others.some((e) => e.slug === entry.slug)) {
    errors.push({ field: "slug", message: "Another entry in the World already uses this address. Choose a different one." });
  }
  if (entry.regionId && !world.regions.some((r) => r.id === entry.regionId)) {
    errors.push({ field: "regionId", message: "Choose a region, or leave it blank." });
  }
  return errors;
}
