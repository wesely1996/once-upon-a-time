import type { Route } from "next";
import Link from "next/link";
import { toLibrarySearchParams } from "@/lib/content/search-params";
import type { Region, StoryQuery, Timeline } from "@/lib/content";

interface LibraryFiltersProps {
  query: StoryQuery;
  regions: Region[];
  timeline: Timeline;
}

const SORT_LABELS = { chronological: "Chronological", newest: "Newest", title: "Title" } as const;

/**
 * URL-driven filters as plain links: no client JS, shareable, back-button
 * friendly. Phase 2 replaces this with the designed filter bar and map panel.
 */
export function LibraryFilters({ query, regions, timeline }: LibraryFiltersProps) {
  const href = (next: StoryQuery) => {
    const qs = toLibrarySearchParams(next);
    return qs ? (`/stories?${qs}` as const) : ("/stories" as const);
  };
  const activeRegion = query.regionIds?.[0];
  const activeEra = query.eraIds?.[0];

  return (
    <div className="space-y-4 text-sm">
      <FilterRow label="Region">
        <Chip href={href({ ...query, regionIds: undefined })} active={!activeRegion}>
          All
        </Chip>
        {orderRegions(regions).map(({ region, depth }) => (
          <Chip
            key={region.id}
            href={href({ ...query, regionIds: activeRegion === region.id ? undefined : [region.id] })}
            active={activeRegion === region.id}
          >
            {depth > 0 && <span aria-hidden>↳ </span>}
            {region.name}
          </Chip>
        ))}
      </FilterRow>
      <FilterRow label="Era">
        <Chip href={href({ ...query, eraIds: undefined })} active={!activeEra}>
          All
        </Chip>
        {[...timeline.eras]
          .sort((a, b) => a.order - b.order)
          .map((era) => (
            <Chip
              key={era.id}
              href={href({ ...query, eraIds: activeEra === era.id ? undefined : [era.id] })}
              active={activeEra === era.id}
            >
              {era.name}
            </Chip>
          ))}
      </FilterRow>
      <FilterRow label="Sort">
        {(Object.keys(SORT_LABELS) as (keyof typeof SORT_LABELS)[]).map((sort) => (
          <Chip key={sort} href={href({ ...query, sort })} active={(query.sort ?? "chronological") === sort}>
            {SORT_LABELS[sort]}
          </Chip>
        ))}
      </FilterRow>
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
      <span className="w-14 shrink-0 text-muted">{label}</span>
      {children}
    </div>
  );
}

function Chip({ href, active, children }: { href: Route; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={active ? "text-accent underline underline-offset-4" : "hover:text-accent"}
    >
      {children}
    </Link>
  );
}

/** Parents followed by their children, depth-first, so sub-regions sit under their parent. */
function orderRegions(regions: Region[]) {
  const result: { region: Region; depth: number }[] = [];
  const visit = (parentId: string | null, depth: number) => {
    for (const region of regions.filter((r) => (r.parentId ?? null) === parentId)) {
      result.push({ region, depth });
      visit(region.id, depth + 1);
    }
  };
  visit(null, 0);
  return result;
}
