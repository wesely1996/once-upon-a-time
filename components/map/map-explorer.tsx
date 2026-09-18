import type { Route } from "next";
import Link from "next/link";
import { libraryHref } from "@/components/library/library-hrefs";
import { getMaps, getRegions, getTimeline, listStories, type Region, type RegionMap, type Story, type Timeline } from "@/lib/content";
import { splitYear } from "@/lib/content/format";
import { detailMapFor } from "@/lib/content/maps";
import { expandRegions } from "@/lib/content/query";
import { countStoriesByRegion } from "@/lib/content/stats";
import { WorldMap } from "./world-map";

export const mapPath = (map: RegionMap): Route => (map.regionId ? `/map/${map.id}` : "/map") as Route;

/** A map with its region panel. `map` is the world map or a detail map. */
export async function MapExplorer({ map, selectedRegionId }: { map: RegionMap; selectedRegionId?: string }) {
  const [maps, regions, timeline, stories] = await Promise.all([getMaps(), getRegions(), getTimeline(), listStories()]);
  const counts = countStoriesByRegion(stories, regions);
  const base = mapPath(map);
  const onMap = map.regions.map((shape) => regions.find((r) => r.id === shape.regionId)).filter((r): r is Region => Boolean(r));
  const region = onMap.find((r) => r.id === selectedRegionId);
  const hrefs = Object.fromEntries(onMap.map((r) => [r.id, (r.id === region?.id ? base : `${base}?region=${r.id}`) as Route]));

  return (
    <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
      <WorldMap
        map={map}
        regions={regions}
        hrefs={hrefs}
        activeRegionId={region?.id}
        counts={counts}
        className="max-h-[85vh] rounded-md border border-rule"
      />

      <section aria-live="polite" aria-label={region ? region.name : "Regions"}>
        {region ? (
          <RegionDetails
            region={region}
            parent={regions.find((r) => r.id === region.parentId)}
            detailMap={detailMapFor(maps, region.id)}
            stories={stories.filter((s) => expandRegions([region.id], regions, true).has(s.regionId))}
            timeline={timeline}
          />
        ) : (
          <>
            <p className="text-muted">Choose a region on the map to see the tales set there.</p>
            <ul className="mt-6 space-y-1.5">
              {[...onMap]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((r) => (
                  <li key={r.id}>
                    <Link href={hrefs[r.id]} prefetch={false} className="flex items-baseline gap-2 hover:text-accent">
                      <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
                      {r.name}
                      {counts[r.id] > 0 && <span className="ml-auto text-sm text-muted">{counts[r.id]}</span>}
                    </Link>
                  </li>
                ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function RegionDetails({
  region,
  parent,
  detailMap,
  stories,
  timeline,
}: {
  region: Region;
  parent?: Region;
  detailMap?: RegionMap;
  stories: Story[];
  timeline: Timeline;
}) {
  return (
    <div>
      <h2 className="border-l-[6px] pl-3 font-display text-3xl font-medium" style={{ borderColor: region.color }}>
        {region.name}
      </h2>
      {parent && (
        <p className="mt-2 text-sm text-muted">
          A province of{" "}
          <Link href={`/map?region=${parent.id}`} className="underline underline-offset-4 hover:text-accent">
            {parent.name}
          </Link>
        </p>
      )}
      {region.description && <p className="mt-4 leading-relaxed">{region.description}</p>}
      {detailMap && (
        <Link
          href={mapPath(detailMap)}
          className="mt-4 inline-block rounded-md border border-accent px-4 py-2 text-accent hover:bg-accent hover:text-bg"
        >
          Open the map of {detailMap.title}
        </Link>
      )}

      <h3 className="mt-8 font-display text-xl font-medium">{stories.length === 1 ? "1 tale" : `${stories.length} tales`}</h3>
      {stories.length > 0 ? (
        <ol className="mt-3 space-y-3">
          {stories.map((story) => (
            <li key={story.id} className="grid grid-cols-[4rem_1fr] gap-3">
              <span className="years text-right font-display text-lg text-muted">{splitYear(story.timeline.year, timeline).value}</span>
              <Link href={`/stories/${story.slug}`} className="font-display text-lg leading-snug hover:text-accent">
                {story.title}
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-muted">No tales are set here yet.</p>
      )}
      {stories.length > 0 && (
        <Link href={libraryHref({ regionIds: [region.id] })} className="mt-6 inline-block text-accent underline underline-offset-4">
          Open these in the library
        </Link>
      )}
    </div>
  );
}
