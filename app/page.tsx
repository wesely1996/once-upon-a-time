import Link from "next/link";
import { libraryHref } from "@/components/library/library-hrefs";
import { WorldMap } from "@/components/map/world-map";
import { getMaps, getRegions, getTimeline, listStories } from "@/lib/content";
import { worldMapOf } from "@/lib/content/maps";
import { splitYear } from "@/lib/content/format";
import { countStoriesByEra, countStoriesByRegion, formatEraSpan } from "@/lib/content/stats";
import { siteConfig } from "@/lib/site";

export default async function HomePage() {
  const [stories, latest, regions, timeline, maps] = await Promise.all([
    listStories(),
    listStories({ sort: "newest" }),
    getRegions(),
    getTimeline(),
    getMaps(),
  ]);
  const map = worldMapOf(maps);
  const regionById = new Map(regions.map((r) => [r.id, r]));
  const eraCounts = countStoriesByEra(stories, timeline);
  const hrefs = Object.fromEntries(regions.map((r) => [r.id, libraryHref({ regionIds: [r.id] })]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <section className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-x-14 lg:gap-y-0">
        <div className="lg:col-start-2">
          <h1 className="font-display text-5xl leading-[1.05] font-medium text-balance">Tales of {siteConfig.world}</h1>
          <p className="mt-5 text-lg leading-relaxed text-pretty">
            Short stories from one world of empires, kingdoms, dukedoms and free federations. Every tale stands on its
            own, and many lead into one another.
          </p>
          <p className="mt-3 text-muted">Choose a nation on the map to see the stories set there.</p>
        </div>
        <WorldMap
          map={map}
          regions={regions}
          hrefs={hrefs}
          counts={countStoriesByRegion(stories, regions)}
          className="max-h-[85vh] rounded-md border border-rule lg:col-start-1 lg:row-span-2 lg:row-start-1"
        />

        <div className="lg:col-start-2">
          <h2 className="font-display text-xl font-medium lg:mt-10">Recently added</h2>
          <ol className="mt-3 divide-y divide-rule border-y border-rule">
            {latest.slice(0, 4).map((story) => {
              const region = regionById.get(story.regionId);
              const year = splitYear(story.timeline.year, timeline);
              return (
                <li key={story.id} className="py-3">
                  <Link href={`/stories/${story.slug}`} className="font-display text-lg leading-snug hover:text-accent">
                    {story.title}
                  </Link>
                  <p className="text-sm text-muted">
                    <span className="years">
                      {year.value} {year.suffix}
                    </span>
                    , {region?.name}
                  </p>
                </li>
              );
            })}
          </ol>
          <Link href="/stories" className="mt-5 inline-block text-accent underline underline-offset-4">
            Browse the whole library
          </Link>
        </div>
      </section>

      <section aria-labelledby="ages" className="mt-20">
        <h2 id="ages" className="font-display text-2xl font-medium">
          Through the ages
        </h2>
        <ol className="mt-5 grid gap-px overflow-hidden rounded-md border border-rule bg-rule md:grid-cols-3">
          {[...timeline.eras]
            .sort((a, b) => a.order - b.order)
            .map((era) => (
              <li key={era.id} className="bg-bg">
                <Link href={`/timeline#${era.id}`} className="block h-full p-5 hover:bg-surface">
                  <span className="block font-display text-xl font-medium">{era.name}</span>
                  <span className="years block text-sm text-muted italic">{formatEraSpan(era, timeline)}</span>
                  {era.description && <span className="mt-3 block text-[0.95rem] leading-relaxed">{era.description}</span>}
                  <span className="mt-3 block text-sm text-accent">
                    {eraCounts[era.id] === 0
                      ? "No tales yet"
                      : eraCounts[era.id] === 1
                        ? "1 tale"
                        : `${eraCounts[era.id]} tales`}
                  </span>
                </Link>
              </li>
            ))}
        </ol>
      </section>
    </div>
  );
}
