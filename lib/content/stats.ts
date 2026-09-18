import { expandRegions } from "./query";
import type { Era, Region, Story, Timeline } from "./types";

/**
 * Stories per region. A parent's count includes its sub-regions, matching
 * how the library filter behaves (Saltcrown Coast includes Varrow).
 */
export function countStoriesByRegion(stories: Story[], regions: Region[]): Record<string, number> {
  return Object.fromEntries(
    regions.map((region) => {
      const ids = expandRegions([region.id], regions, true);
      return [region.id, stories.filter((s) => ids.has(s.regionId)).length];
    }),
  );
}

export function countStoriesByEra(stories: Story[], timeline: Timeline): Record<string, number> {
  return Object.fromEntries(
    timeline.eras.map((era) => [era.id, stories.filter((s) => s.timeline.eraId === era.id).length]),
  );
}

/** Eras in order, each with its stories sorted chronologically. */
export function groupStoriesByEra(stories: Story[], timeline: Timeline): { era: Era; stories: Story[] }[] {
  return [...timeline.eras]
    .sort((a, b) => a.order - b.order)
    .map((era) => ({
      era,
      stories: stories
        .filter((s) => s.timeline.eraId === era.id)
        .sort((a, b) => a.timeline.year - b.timeline.year || (a.timeline.order ?? 0) - (b.timeline.order ?? 0)),
    }));
}

/** "0 to 112 AS", "4000 before AS to 1 before AS", "113 AS onwards" */
export function formatEraSpan(era: Era, timeline: Timeline): string {
  const suffix = timeline.yearSuffix ?? "";
  const year = (y: number) => (y < 0 ? `${Math.abs(y)} before ${suffix}` : `${y} ${suffix}`).trim();
  return era.endYear === null ? `${year(era.startYear)} onwards` : `${year(era.startYear)} to ${year(era.endYear)}`;
}
