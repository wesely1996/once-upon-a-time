import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StoryMeta } from "@/components/library/story-meta";
import { LinkedStories } from "@/components/reader/linked-stories";
import { PremiumBadge } from "@/components/reader/premium-badge";
import { PremiumGate } from "@/components/reader/premium-gate";
import { StoryBody } from "@/components/reader/story-body";
import { StoryNav } from "@/components/reader/story-nav";
import { canReadFull } from "@/lib/auth/policy";
import { getViewer } from "@/lib/auth/viewer";
import { getRegions, getStoryBody, getStoryBySlug, getTimeline, listStories } from "@/lib/content";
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

  const { outgoing, backlinks } = resolveStoryLinks(story, published);
  const { previous, next } = chronologicalNeighbors(story, published);

  return (
    <main className="mx-auto max-w-[66ch] px-4 py-16">
      <Link href="/stories" className="text-sm text-muted hover:text-accent">
        ← The Library
      </Link>
      <article className="mt-10">
        <header className="mb-10">
          <StoryMeta story={story} regions={regions} timeline={timeline} linked />
          <h1 className="mt-3 text-4xl leading-tight">{story.title}</h1>
          {story.subtitle && <p className="mt-3 text-lg italic text-muted">{story.subtitle}</p>}
          <p className="mt-4 text-sm text-muted">
            {story.readingMinutes} min read
            {story.access === "premium" && <PremiumBadge className="ml-3" />}
          </p>
        </header>
        <StoryBody source={teaser} />
        {truncated && <PremiumGate />}
      </article>
      <LinkedStories outgoing={outgoing} backlinks={backlinks} />
      <StoryNav previous={previous} next={next} />
    </main>
  );
}
