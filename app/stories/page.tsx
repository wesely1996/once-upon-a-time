import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogueCard } from "@/components/library/catalogue-card";
import { FilterSidebar } from "@/components/library/filter-sidebar";
import { libraryHref } from "@/components/library/library-hrefs";
import { getMaps, getRegions, getTimeline, listStories, type Region, type StoryQuery, type Timeline } from "@/lib/content";
import { worldMapOf } from "@/lib/content/maps";
import { splitYear } from "@/lib/content/format";
import { parseLibrarySearchParams } from "@/lib/content/search-params";
import { countStoriesByEra, countStoriesByRegion } from "@/lib/content/stats";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Library",
  description: `Every tale of ${siteConfig.world}, by region and era.`,
};

const SORTS = [
  { id: "chronological", label: "In world order" },
  { id: "newest", label: "Newest" },
  { id: "title", label: "Title" },
] as const;

export default function LibraryPage({ searchParams }: PageProps<"/stories">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">The Library</h1>
      {/* Everything below depends on the URL's filters, so it streams in. */}
      <Suspense fallback={<p className="mt-10 text-muted">Opening the stacks…</p>}>
        <FilteredLibrary searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FilteredLibrary({ searchParams }: Pick<PageProps<"/stories">, "searchParams">) {
  const query = parseLibrarySearchParams(await searchParams);
  const [stories, all, regions, timeline, maps] = await Promise.all([
    listStories(query),
    listStories(),
    getRegions(),
    getTimeline(),
    getMaps(),
  ]);
  const map = worldMapOf(maps);
  const filtered = Boolean(query.regionIds || query.eraIds || query.yearFrom !== undefined || query.yearTo !== undefined);

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[17rem_1fr] lg:gap-14">
      <aside aria-label="Filters" className="lg:sticky lg:top-6 lg:self-start">
        <FilterSidebar
          query={query}
          regions={regions}
          timeline={timeline}
          map={map}
          regionCounts={countStoriesByRegion(all, regions)}
          eraCounts={countStoriesByEra(all, timeline)}
        />
      </aside>

      <section aria-labelledby="results" className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-rule pb-4">
          <p id="results" aria-live="polite" className="text-muted">
            {describeResults(stories.length, query, regions, timeline)}
            {filtered && (
              <>
                {" "}
                <Link href={libraryHref({ sort: query.sort })} className="text-accent underline underline-offset-4">
                  Clear filters
                </Link>
              </>
            )}
          </p>
          <ul aria-label="Sort" className="flex gap-4 text-sm">
            {SORTS.map((sort) => {
              const active = (query.sort ?? "chronological") === sort.id;
              return (
                <li key={sort.id}>
                  <Link
                    href={libraryHref({ ...query, sort: sort.id })}
                    aria-current={active ? "true" : undefined}
                    className={active ? "text-ink underline decoration-accent decoration-2 underline-offset-4" : "text-muted hover:text-ink"}
                  >
                    {sort.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {stories.length > 0 ? (
          <ol className="mt-6 space-y-4">
            {stories.map((story) => (
              <li key={story.id}>
                <CatalogueCard story={story} regions={regions} timeline={timeline} />
              </li>
            ))}
          </ol>
        ) : (
          <div className="mt-10 max-w-prose">
            <p className="font-display text-2xl">No tales on this shelf yet.</p>
            <p className="mt-2 text-muted">
              Nothing matches these filters. Try another region or era, or{" "}
              <Link href="/stories" className="text-accent underline underline-offset-4">
                browse every story
              </Link>
              .
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

/** "2 stories set in the Saltcrown Coast, in the Age of Crowns, from 1200 AS" */
function describeResults(count: number, query: StoryQuery, regions: Region[], timeline: Timeline): string {
  const parts = [`${count} ${count === 1 ? "story" : "stories"}`];
  const region = regions.find((r) => r.id === query.regionIds?.[0]);
  const era = timeline.eras.find((e) => e.id === query.eraIds?.[0]);
  const year = (y: number) => {
    const { value, suffix } = splitYear(y, timeline);
    return `${value} ${suffix}`;
  };
  if (region) parts.push(`set in ${region.name}`);
  if (era) parts.push(`in ${era.name}`);
  if (query.yearFrom !== undefined && query.yearTo !== undefined) parts.push(`between ${year(query.yearFrom)} and ${year(query.yearTo)}`);
  else if (query.yearFrom !== undefined) parts.push(`from ${year(query.yearFrom)}`);
  else if (query.yearTo !== undefined) parts.push(`up to ${year(query.yearTo)}`);
  return parts.join(", ").replace(/, set in/, " set in") + ".";
}
