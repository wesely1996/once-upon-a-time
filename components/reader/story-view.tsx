import Link from "next/link";
import { libraryHref } from "@/components/library/library-hrefs";
import { formatTimelinePosition } from "@/lib/content/format";
import { chronologicalNeighbors, resolveStoryLinks } from "@/lib/content/links";
import type { Region, Story, Timeline } from "@/lib/content";
import { LinkedStories } from "./linked-stories";
import { AccessBadge } from "./access-badge";
import { StoryNav } from "./story-nav";

interface StoryViewProps {
  story: Story;
  /** The writer's profile, when they have one: the byline then links to it. */
  author?: { name: string; alias?: string } | null;
  /** The story text (and, for premium stories, whatever follows the teaser). */
  children: React.ReactNode;
  /** Published stories, for links, backlinks and chronology. */
  published: Story[];
  regions: Region[];
  timeline: Timeline;
  /** Shown above the title, e.g. the admin preview notice. */
  notice?: React.ReactNode;
}

/** The reading layout, shared by the public story page and the writer's preview. */
export function StoryView({ story, author, children, published, regions, timeline, notice }: StoryViewProps) {
  const region = regions.find((r) => r.id === story.regionId);
  const era = timeline.eras.find((e) => e.id === story.timeline.eraId);
  const { outgoing, backlinks } = resolveStoryLinks(story, published);
  const { previous, next } = chronologicalNeighbors(story, published);

  return (
    <div className="px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-[var(--reading-measure)] [font-size:var(--reading-size)]">
        {notice ?? (
          <Link href="/stories" className="text-base text-muted hover:text-accent">
            Library
          </Link>
        )}

        <article className="mt-10 sm:mt-14">
          <header className="mb-12 text-center">
            <p className="years text-base text-muted">{formatTimelinePosition(story.timeline, timeline)}</p>
            <h1 className="mt-3 font-display text-4xl leading-tight font-medium text-balance sm:text-5xl">{story.title}</h1>
            {story.subtitle && (
              <p className="mx-auto mt-4 max-w-[36ch] font-display text-xl text-muted italic text-balance">{story.subtitle}</p>
            )}
            {(author?.name ?? story.authorName) && (
              <p className="mt-5 font-display text-lg">
                <span className="text-muted italic">Written by</span>{" "}
                {author?.alias ? (
                  <Link href={`/profiles/${author.alias}`} className="underline decoration-rule underline-offset-4 hover:text-accent">
                    {author.name}
                  </Link>
                ) : (
                  (author?.name ?? story.authorName)
                )}
              </p>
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
                  <Link href={libraryHref({ eraIds: [era.id] })} className="underline decoration-rule underline-offset-4 hover:text-accent">
                    {era.name.replace(/^The /, "the ")}
                  </Link>
                </>
              )}
              . {story.readingMinutes} min read.
              <AccessBadge access={story.access} className="ml-2" />
            </p>
          </header>

          {children}
        </article>

        <LinkedStories outgoing={outgoing} backlinks={backlinks} regions={regions} timeline={timeline} />
        <StoryNav previous={previous} next={next} timeline={timeline} />
      </div>
    </div>
  );
}
