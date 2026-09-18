import type { Region, Story, StoryQuery } from "./types";

/**
 * Pure filtering/sorting over an in-memory story list. Backends that can't
 * push queries down (files, Sheets) share this; a DB adapter would translate
 * StoryQuery into SQL instead.
 */
export function applyStoryQuery(stories: Story[], regions: Region[], query: StoryQuery = {}): Story[] {
  const status = query.status ?? "published";
  const regionIds = query.regionIds?.length
    ? expandRegions(query.regionIds, regions, query.includeSubregions ?? true)
    : null;

  const filtered = stories.filter((story) => {
    if (status !== "any" && story.status !== status) return false;
    if (regionIds && !regionIds.has(story.regionId)) return false;
    if (query.eraIds?.length && !query.eraIds.includes(story.timeline.eraId)) return false;
    if (query.yearFrom !== undefined && story.timeline.year < query.yearFrom) return false;
    if (query.yearTo !== undefined && story.timeline.year > query.yearTo) return false;
    if (query.access && story.access !== query.access) return false;
    return true;
  });

  return filtered.sort(comparators[query.sort ?? "chronological"]);
}

/** Region ids plus, optionally, all of their descendants. */
export function expandRegions(ids: string[], regions: Region[], includeSubregions: boolean): Set<string> {
  const result = new Set(ids);
  if (!includeSubregions) return result;

  let grew = true;
  while (grew) {
    grew = false;
    for (const region of regions) {
      if (region.parentId && result.has(region.parentId) && !result.has(region.id)) {
        result.add(region.id);
        grew = true;
      }
    }
  }
  return result;
}

const comparators: Record<NonNullable<StoryQuery["sort"]>, (a: Story, b: Story) => number> = {
  chronological: (a, b) =>
    a.timeline.year - b.timeline.year ||
    (a.timeline.order ?? 0) - (b.timeline.order ?? 0) ||
    a.title.localeCompare(b.title),
  newest: (a, b) => (b.publishedAt ?? b.createdAt).localeCompare(a.publishedAt ?? a.createdAt),
  title: (a, b) => a.title.localeCompare(b.title),
};
