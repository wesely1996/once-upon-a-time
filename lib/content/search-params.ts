import { slugSchema } from "./schema";
import type { StoryQuery } from "./types";

/** Library filters as they appear in the URL: /stories?region=varrow&era=age-of-crowns&from=100&to=1300&sort=newest */
export type LibrarySearchParams = Record<string, string | string[] | undefined>;

const SORTS = ["chronological", "newest", "title"] as const;

function values(raw: string | string[] | undefined): string[] {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list.flatMap((v) => v.split(",")).filter((v) => slugSchema.safeParse(v).success);
}

function integer(raw: string | string[] | undefined): number | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^-?\d{1,6}$/.test(value)) return undefined;
  return Number(value);
}

/** Untrusted URL params → a safe StoryQuery. Invalid values are dropped, never thrown. */
export function parseLibrarySearchParams(params: LibrarySearchParams): StoryQuery {
  const sortRaw = Array.isArray(params.sort) ? params.sort[0] : params.sort;
  const query: StoryQuery = {
    sort: SORTS.find((s) => s === sortRaw) ?? "chronological",
  };
  const regionIds = values(params.region);
  const eraIds = values(params.era);
  if (regionIds.length) query.regionIds = regionIds;
  if (eraIds.length) query.eraIds = eraIds;
  const yearFrom = integer(params.from);
  const yearTo = integer(params.to);
  if (yearFrom !== undefined) query.yearFrom = yearFrom;
  if (yearTo !== undefined) query.yearTo = yearTo;
  return query;
}

/** StoryQuery → query string (without "?"), omitting defaults. */
export function toLibrarySearchParams(query: StoryQuery): string {
  const params = new URLSearchParams();
  if (query.regionIds?.length) params.set("region", query.regionIds.join(","));
  if (query.eraIds?.length) params.set("era", query.eraIds.join(","));
  if (query.yearFrom !== undefined) params.set("from", String(query.yearFrom));
  if (query.yearTo !== undefined) params.set("to", String(query.yearTo));
  if (query.sort && query.sort !== "chronological") params.set("sort", query.sort);
  return params.toString();
}
