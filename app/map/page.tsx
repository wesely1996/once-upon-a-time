import type { Metadata, Route } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { libraryHref } from "@/components/library/library-hrefs";
import { WorldMap } from "@/components/map/world-map";
import { getRegions, getTimeline, getWorldMap, listStories, type Region, type Story, type Timeline } from "@/lib/content";
import { expandRegions } from "@/lib/content/query";
import { splitYear } from "@/lib/content/format";
import { slugSchema } from "@/lib/content/schema";
import { countStoriesByRegion } from "@/lib/content/stats";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Map",
  description: `The regions of ${siteConfig.world} and the tales set in each.`,
};

export default function MapPage({ searchParams }: PageProps<"/map">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">The map of {siteConfig.world}</h1>
      {/* The fallback is the full atlas without a selection, so the static shell is already useful. */}
      <Suspense fallback={<MapExplorer />}>
        <SelectedRegion searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SelectedRegion({ searchParams }: Pick<PageProps<"/map">, "searchParams">) {
  const raw = (await searchParams).region;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return <MapExplorer regionId={slugSchema.safeParse(value).success ? value : undefined} />;
}

async function MapExplorer({ regionId }: { regionId?: string }) {
  const [map, regions, timeline, stories] = await Promise.all([getWorldMap(), getRegions(), getTimeline(), listStories()]);
  const counts = countStoriesByRegion(stories, regions);
  const region = regions.find((r) => r.id === regionId);
  const hrefs = Object.fromEntries(
    regions.map((r) => [r.id, (r.id === region?.id ? "/map" : `/map?region=${r.id}`) as Route]),
  );

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-12">
      <WorldMap
        id="atlas"
        map={map}
        regions={regions}
        hrefs={hrefs}
        activeRegionId={region?.id}
        counts={counts}
        className="rounded-md border border-rule"
      />

      <section aria-live="polite" aria-label={region ? region.name : "Regions"}>
        {region ? (
          <RegionDetails
            region={region}
            parent={regions.find((r) => r.id === region.parentId)}
            subregions={regions.filter((r) => r.parentId === region.id)}
            stories={stories.filter((s) => expandRegions([region.id], regions, true).has(s.regionId))}
            timeline={timeline}
          />
        ) : (
          <>
            <p className="text-muted">Choose a region on the map to see the tales set there.</p>
            <ul className="mt-6 space-y-2">
              {regions.map((r) => (
                <li key={r.id} className={r.parentId ? "pl-5" : undefined}>
                  <Link href={hrefs[r.id]} className="flex items-baseline gap-2 hover:text-accent">
                    <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />
                    {r.name}
                    <span className="ml-auto text-sm text-muted">{counts[r.id]}</span>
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
  subregions,
  stories,
  timeline,
}: {
  region: Region;
  parent?: Region;
  subregions: Region[];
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
          Part of{" "}
          <Link href={`/map?region=${parent.id}`} className="underline underline-offset-4 hover:text-accent">
            {parent.name}
          </Link>
        </p>
      )}
      {region.description && <p className="mt-4 leading-relaxed">{region.description}</p>}
      {subregions.length > 0 && (
        <p className="mt-3 text-sm text-muted">
          Includes{" "}
          {subregions.map((child, i) => (
            <span key={child.id}>
              {i > 0 && ", "}
              <Link href={`/map?region=${child.id}`} className="underline underline-offset-4 hover:text-accent">
                {child.name}
              </Link>
            </span>
          ))}
        </p>
      )}

      <h3 className="mt-8 font-display text-xl font-medium">{stories.length === 1 ? "1 tale" : `${stories.length} tales`}</h3>
      {stories.length > 0 ? (
        <ol className="mt-3 space-y-3">
          {stories.map((story) => {
            const year = splitYear(story.timeline.year, timeline);
            return (
              <li key={story.id} className="grid grid-cols-[4rem_1fr] gap-3">
                <span className="years text-right font-display text-lg text-muted">{year.value}</span>
                <Link href={`/stories/${story.slug}`} className="font-display text-lg leading-snug hover:text-accent">
                  {story.title}
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="mt-2 text-muted">No tales are set here yet.</p>
      )}
      {stories.length > 0 && (
        <Link
          href={libraryHref({ regionIds: [region.id] })}
          className="mt-6 inline-block text-accent underline underline-offset-4"
        >
          Open these in the library
        </Link>
      )}
    </div>
  );
}
