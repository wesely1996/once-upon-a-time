import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LibraryFilters } from "@/components/library/library-filters";
import { StoryList } from "@/components/library/story-list";
import { getRegions, getTimeline, listStories } from "@/lib/content";
import { parseLibrarySearchParams } from "@/lib/content/search-params";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Library",
  description: `Every tale of ${siteConfig.world}, filterable by region and era.`,
};

export default function LibraryPage({ searchParams }: PageProps<"/stories">) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <header className="mb-10">
        <Link href="/" className="text-sm uppercase tracking-[0.2em] text-muted hover:text-accent">
          {siteConfig.name}
        </Link>
        <h1 className="mt-2 text-4xl">The Library</h1>
      </header>
      {/* Filters depend on the URL, so they stream in; the header above is static. */}
      <Suspense fallback={<p className="text-muted">Opening the stacks…</p>}>
        <FilteredLibrary searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function FilteredLibrary({ searchParams }: Pick<PageProps<"/stories">, "searchParams">) {
  const query = parseLibrarySearchParams(await searchParams);
  const [stories, regions, timeline] = await Promise.all([listStories(query), getRegions(), getTimeline()]);

  return (
    <>
      <LibraryFilters query={query} regions={regions} timeline={timeline} />
      <p className="mb-8 mt-8 border-b border-border pb-4 text-sm text-muted">
        {stories.length} {stories.length === 1 ? "story" : "stories"}
      </p>
      {stories.length > 0 ? (
        <StoryList stories={stories} regions={regions} timeline={timeline} />
      ) : (
        <p className="text-muted">
          No tales match these filters.{" "}
          <Link href="/stories" className="text-accent underline underline-offset-4">
            Show all stories
          </Link>
        </p>
      )}
    </>
  );
}
