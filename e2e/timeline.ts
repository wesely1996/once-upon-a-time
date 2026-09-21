import { readFileSync } from "node:fs";
import path from "node:path";

// The e2e suite reads the real world timeline, so tests stay valid whatever the
// eras are set to. Story years must sit inside their era, or a save is refused;
// deriving them here means a timeline edit never breaks these specs again.

interface Era {
  id: string;
  name: string;
  startYear: number;
  endYear: number | null;
  order: number;
}
interface Timeline {
  yearSuffix: string;
  eras: Era[];
}

const timeline: Timeline = JSON.parse(readFileSync(path.join(process.cwd(), "data", "timeline.json"), "utf8"));

export const eras = [...timeline.eras].sort((a, b) => a.order - b.order);
export const yearSuffix = timeline.yearSuffix ?? "";

/** Where a present-day story goes: the open-ended era if there is one, else the last. */
export const currentEra: Era = eras.find((e) => e.endYear === null) ?? eras[eras.length - 1];

/** The era whose range contains `year`. Timelines are contiguous, so a sensible year always lands somewhere. */
export function eraForYear(year: number): Era {
  const era = eras.find((e) => year >= e.startYear && (e.endYear === null || year <= e.endYear));
  if (!era) throw new Error(`No era in data/timeline.json contains the year ${year}; adjust the test's year.`);
  return era;
}

/** A year comfortably inside an era. */
export function yearIn(era: Era): number {
  return era.endYear === null ? era.startYear + 5 : Math.floor((era.startYear + era.endYear) / 2);
}

/** The exact "runs from …" span the writer's form shows (matches lib/content/stats.ts formatEraSpan). */
export function eraSpan(era: Era): string {
  const y = (n: number) => (n < 0 ? `${Math.abs(n)} before ${yearSuffix}` : `${n} ${yearSuffix}`).trim();
  return era.endYear === null ? `${y(era.startYear)} onwards` : `${y(era.startYear)} to ${y(era.endYear)}`;
}
