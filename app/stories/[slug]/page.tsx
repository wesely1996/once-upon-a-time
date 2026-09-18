import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { libraryHref } from "@/components/library/library-hrefs";
import { LinkedStories } from "@/components/reader/linked-stories";
import { PremiumBadge } from "@/components/reader/premium-badge";
import { PremiumGate } from "@/components/reader/premium-gate";
import { StoryBody } from "@/components/reader/story-body";
import { StoryNav } from "@/components/reader/story-nav";
import { canReadFull } from "@/lib/auth/policy";
import { getViewer } from "@/lib/auth/viewer";
import { getRegions, getStoryBody, getStoryBySlug, getTimeline, listStories } from "@/lib/content";
import { formatTimelinePosition } from "@/lib/content/format";
import { chronologicalNeighbors, resolveStoryLinks } from "@/lib/content/links";
import { DEFAULT_TEASER_PARAGRAPHS, splitTeaser } from "@/lib/content/teaser";

// Every published slug is prerendered below, and content changes redeploy, so
// an unknown slug is always a 404. Allowing this route to block lets that 404
// carry a real status code instead of streaming a soft 404 inside a shell.
export const instant = false;

export async function generateStaticParams() {
  const stories = await listStories();
  return stories.map((story) => ({ slug: story.slug }));
}

async function getPublishedStory(slug: string) {
  const story = await getStoryBySlug(slug);
  return story?.status === "published" ? story : null;
}

export async function generateMetadata({ params }: PageProps<"/stories/[slug]">): Promise<Metadata> {
  const story = await getPublishedStory((await params).slug);
  if (!story) return {};
  return { title: story.title, description: story.subtitle ?? story.excerpt };
}

export default async function StoryPage({ params }: PageProps<"/stories/[slug]">) {
  const story = await getPublishedStory((await params).slug);
  if (!story) notFound();

  const [body, published, regions, timeline, viewer] = await Promise.all([
    getStoryBody(story.id),
    listStories(),
    getRegions(),
    getTimeline(),
    getViewer(),
  ]);
  if (body === null) throw new Error(`Story ${story.id} has no body file`);

  // Gate on the server: a viewer without access never receives the full text.
  const fullAccess = canReadFull(story, viewer);
  const { teaser, truncated } = fullAccess
    ? { teaser: body, truncated: false }
    : splitTeaser(body, story.teaserParagraphs ?? DEFAULT_TEASER_PARAGRAPHS);

  const region = regions.find((r) => r.id === story.regionId);
  const era = timeline.eras.find((e) => e.id === story.timeline.eraId);
  const { outgoing, backlinks } = resolveStoryLinks(story, published);
  const { previous, next } = chronologicalNeighbors(story, published);

  return (
    <div className="px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-[var(--reading-measure)] [font-size:var(--reading-size)]">
        <Link href="/stories" className="text-base text-muted hover:text-accent">
          Library
        </Link>

        <article className="mt-10 sm:mt-14">
          <header className="mb-12 text-center">
            <p className="years text-base text-muted">{formatTimelinePosition(story.timeline, timeline)}</p>
            <h1 className="mt-3 font-display text-4xl leading-tight font-medium text-balance sm:text-5xl">{story.title}</h1>
            {story.subtitle && (
              <p className="mx-auto mt-4 max-w-[36ch] font-display text-xl text-muted italic text-balance">{story.subtitle}</p>
            )}
            <p className="mt-6 text-base text-muted">
              Set in{" "}
              {region ? (
                <Link href={`/map?region=${region.id}`} className="underline decoration-rule underline-offset-4 hover:text-accent">
                  {region.name}
                </Link>
              ) : (
                story.regionId
              )}
              {era && (
                <>
                  , in{" "}
                  <Link
                    href={libraryHref({ eraIds: [era.id] })}
                    className="underline decoration-rule underline-offset-4 hover:text-accent"
                  >
                    {era.name.replace(/^The /, "the ")}
                  </Link>
                </>
              )}
              . {story.readingMinutes} min read.
              {story.access === "premium" && <PremiumBadge className="ml-2" />}
            </p>
          </header>

          <StoryBody source={teaser} />
          {truncated && <PremiumGate />}
        </article>

        <LinkedStories outgoing={outgoing} backlinks={backlinks} regions={regions} timeline={timeline} />
        <StoryNav previous={previous} next={next} timeline={timeline} />
      </div>
    </div>
  );
}
