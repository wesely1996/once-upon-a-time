import type { RegionMap } from "./types";

/** The map of the whole world: the one that doesn't zoom into a region. */
export function worldMapOf(maps: RegionMap[]): RegionMap {
  const world = maps.find((m) => !m.regionId);
  if (!world) throw new Error("data/maps.json needs a world map (one without a regionId).");
  return world;
}

/** The detail map that zooms into a region, if it has one. */
export function detailMapFor(maps: RegionMap[], regionId: string | undefined): RegionMap | undefined {
  return regionId ? maps.find((m) => m.regionId === regionId) : undefined;
}
