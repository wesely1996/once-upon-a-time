import type { Timeline, TimelinePosition } from "./types";

/** "Autumn, 1247 AS" if a label is set, else "1247 AS"; negative years read as "312 before AS". */
export function formatTimelinePosition(position: TimelinePosition, timeline: Timeline): string {
  if (position.label) return position.label;
  const suffix = timeline.yearSuffix ?? "";
  return position.year < 0
    ? `${Math.abs(position.year)} before ${suffix}`.trim()
    : `${position.year} ${suffix}`.trim();
}

/** Year split for display: { value: "1247", era: "AS" } or { value: "312", era: "before AS" }. */
export function splitYear(year: number, timeline: Timeline): { value: string; suffix: string } {
  const suffix = timeline.yearSuffix ?? "";
  return year < 0
    ? { value: String(Math.abs(year)), suffix: `before ${suffix}`.trim() }
    : { value: String(year), suffix };
}
