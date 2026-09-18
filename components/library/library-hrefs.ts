import type { Route } from "next";
import { toLibrarySearchParams } from "@/lib/content/search-params";
import type { StoryQuery } from "@/lib/content";

/** Library URL for a query, e.g. /stories?region=varrow. */
export function libraryHref(query: StoryQuery): Route {
  const qs = toLibrarySearchParams(query);
  return (qs ? `/stories?${qs}` : "/stories") as Route;
}

/** Toggle a single-value region/era filter while keeping the rest of the query. */
export function toggleFilter(query: StoryQuery, key: "regionIds" | "eraIds", id: string): Route {
  const active = query[key]?.includes(id);
  return libraryHref({ ...query, [key]: active ? undefined : [id] });
}
