import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GatedRemainder, GatedRemainderPending } from "@/components/reader/gated-remainder";
import { StoryBody } from "@/components/reader/story-body";
import { StoryView } from "@/components/reader/story-view";
import { getRegions, getStoryBody, getStoryBySlug, getTimeline, listStories } from "@/lib/content";
import { getProfile } from "@/lib/users/public";
import { DEFAULT_TEASER_PARAGRAPHS, splitStory } from "@/lib/content/teaser";

// Every published slug is prerendered below, and content changes redeploy, so
// an unknown slug is always a 404. Allowing this route to block lets that 404
// carry a real status code instead of streaming a soft 404 inside a shell.
export const instant = false;

export async function generateStaticParams() {
  const stories = await listStories();
  // Cache Components needs at least one path to check the route with; while the
  // library is empty, a slug that can't exist stands in and 404s like any other.
  if (stories.length === 0) return [{ slug: "no-tales-yet" }];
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

  const [body, published, regions, timeline, author] = await Promise.all([
    getStoryBody(story.id),
    listStories(),
    getRegions(),
    getTimeline(),
    story.authorId ? getProfile(story.authorId) : null,
  ]);
  if (body === null) throw new Error(`Story ${story.id} has no body file`);

  return (
    <StoryView story={story} author={author} published={published} regions={regions} timeline={timeline}>
      {story.access === "free" ? (
        <StoryBody source={body} />
      ) : (
        <>
          {/* The teaser is part of the static page; the rest depends on who is reading. */}
          <StoryBody source={splitStory(body, story.teaserParagraphs ?? DEFAULT_TEASER_PARAGRAPHS).teaser} />
          <Suspense fallback={<GatedRemainderPending />}>
            <GatedRemainder story={story} />
          </Suspense>
        </>
      )}
    </StoryView>
  );
}
