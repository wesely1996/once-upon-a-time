import Link from "next/link";
import { WorldMap } from "@/components/map/world-map";
import { formatEraSpan } from "@/lib/content/stats";
import type { Region, RegionMap, StoryQuery, Timeline } from "@/lib/content";
import { libraryHref, toggleFilter } from "./library-hrefs";

interface FilterSidebarProps {
  query: StoryQuery;
  regions: Region[];
  timeline: Timeline;
  map: RegionMap;
  regionCounts: Record<string, number>;
  eraCounts: Record<string, number>;
}

export function FilterSidebar({ query, regions, timeline, map, regionCounts, eraCounts }: FilterSidebarProps) {
  const activeRegion = query.regionIds?.[0];
  const activeEra = query.eraIds?.[0];
  const regionHrefs = Object.fromEntries(regions.map((r) => [r.id, toggleFilter(query, "regionIds", r.id)]));
  // A nation's provinces are listed only while it (or one of them) is chosen; 38 rows would bury the list.
  const expanded = new Set<string>();
  for (let id = activeRegion; id; id = regions.find((r) => r.id === id)?.parentId ?? undefined) expanded.add(id);

  return (
    <div className="space-y-8 text-[0.95rem]">
      <WorldMap
        map={map}
        regions={regions}
        hrefs={regionHrefs}
        activeRegionId={activeRegion}
        className="hidden rounded-md border border-rule lg:block"
      />

      <nav aria-labelledby="filter-regions">
        <h2 id="filter-regions" className="mb-2 font-display text-lg font-medium">
          Regions
        </h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 lg:block lg:space-y-0.5">
          {orderRegions(regions, expanded).map(({ region, depth }) => {
            const active = activeRegion === region.id;
            return (
              <li key={region.id} className={depth > 0 ? "lg:pl-5" : undefined}>
                <Link
                  href={regionHrefs[region.id]}
                  prefetch={false}
                  aria-current={active ? "true" : undefined}
                  className={`group flex items-baseline gap-2 py-0.5 ${active ? "text-ink" : "text-muted hover:text-ink"}`}
                >
                  <span
                    aria-hidden
                    className="inline-block h-2.5 w-2.5 shrink-0 translate-y-[-1px] rounded-full"
                    style={{ background: region.color ?? "var(--rule)" }}
                  />
                  <span className={active ? "underline decoration-accent decoration-2 underline-offset-4" : undefined}>
                    {region.name}
                  </span>
                  <span className="hidden text-sm text-muted lg:ml-auto lg:inline">{regionCounts[region.id] ?? 0}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <nav aria-labelledby="filter-eras">
        <h2 id="filter-eras" className="mb-2 font-display text-lg font-medium">
          Eras
        </h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 lg:block lg:space-y-1.5">
          {[...timeline.eras]
            .sort((a, b) => a.order - b.order)
            .map((era) => {
              const active = activeEra === era.id;
              return (
                <li key={era.id}>
                  <Link
                    href={toggleFilter(query, "eraIds", era.id)}
                    prefetch={false}
                    aria-current={active ? "true" : undefined}
                    className={`block ${active ? "text-ink" : "text-muted hover:text-ink"}`}
                  >
                    <span className="flex items-baseline gap-2">
                      <span className={active ? "underline decoration-accent decoration-2 underline-offset-4" : undefined}>
                        {era.name}
                      </span>
                      <span className="hidden text-sm lg:ml-auto lg:inline">{eraCounts[era.id] ?? 0}</span>
                    </span>
                    <span className="years hidden text-sm italic lg:block">{formatEraSpan(era, timeline)}</span>
                  </Link>
                </li>
              );
            })}
        </ul>
      </nav>

      <details open={query.yearFrom !== undefined || query.yearTo !== undefined} className="group">
        <summary className="cursor-pointer font-display text-lg font-medium marker:text-muted">Years</summary>
        <form action="/stories" className="mt-3 space-y-3">
          <fieldset>
            <legend className="sr-only">Year range</legend>
            {/* Keep the other filters when applying a year range. */}
            {query.regionIds && <input type="hidden" name="region" value={query.regionIds.join(",")} />}
            {query.eraIds && <input type="hidden" name="era" value={query.eraIds.join(",")} />}
            {query.sort && query.sort !== "chronological" && <input type="hidden" name="sort" value={query.sort} />}
            <div className="flex items-end gap-3">
              <label className="flex-1 text-sm text-muted">
                From
                <input
                  type="number"
                  name="from"
                  inputMode="numeric"
                  defaultValue={query.yearFrom}
                  placeholder="Any"
                  className="mt-1 block w-full rounded-md border border-rule bg-surface px-2.5 py-1.5 text-ink"
                />
              </label>
              <label className="flex-1 text-sm text-muted">
                To
                <input
                  type="number"
                  name="to"
                  inputMode="numeric"
                  defaultValue={query.yearTo}
                  placeholder="Any"
                  className="mt-1 block w-full rounded-md border border-rule bg-surface px-2.5 py-1.5 text-ink"
                />
              </label>
            </div>
          </fieldset>
          <div className="flex items-baseline gap-4">
            <button
              type="submit"
              className="rounded-md border border-accent px-3 py-1.5 text-sm text-accent hover:bg-accent hover:text-bg"
            >
              Apply years
            </button>
            {(query.yearFrom !== undefined || query.yearTo !== undefined) && (
              <Link
                href={libraryHref({ ...query, yearFrom: undefined, yearTo: undefined })}
                className="text-sm text-muted underline underline-offset-4 hover:text-accent"
              >
                Any year
              </Link>
            )}
          </div>
        </form>
      </details>
    </div>
  );
}

/** Nations alphabetically; an expanded nation is followed by its provinces. */
function orderRegions(regions: Region[], expanded: Set<string>) {
  const result: { region: Region; depth: number }[] = [];
  const visit = (parentId: string | null, depth: number) => {
    const level = regions.filter((r) => (r.parentId ?? null) === parentId).sort((a, b) => a.name.localeCompare(b.name));
    for (const region of level) {
      result.push({ region, depth });
      if (expanded.has(region.id)) visit(region.id, depth + 1);
    }
  };
  visit(null, 0);
  return result;
}
