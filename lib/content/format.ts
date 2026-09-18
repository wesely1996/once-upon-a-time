import type { Timeline, TimelinePosition } from "./types";

/** "Autumn, 1247 AS" if a label is set, else "1247 AS"; negative years read as "312 before AS". */
export function formatTimelinePosition(position: TimelinePosition, timeline: Timeline): string {
  if (position.label) return position.label;
  const suffix = timeline.yearSuffix ?? "";
  return position.year < 0
    ? `${Math.abs(position.year)} before ${suffix}`.trim()
    : `${position.year} ${suffix}`.trim();
}
