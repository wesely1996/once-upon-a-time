import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoryView } from "@/components/reader/story-view";
import { canReadFull } from "@/lib/auth/policy";
import { ANONYMOUS } from "@/lib/auth/viewer";
import { getRegions, getStoryBody, getStoryBySlug, getTimeline, listStories } from "@/lib/content";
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

  const [body, published, regions, timeline] = await Promise.all([
    getStoryBody(story.id),
    listStories(),
    getRegions(),
    getTimeline(),
  ]);
  if (body === null) throw new Error(`Story ${story.id} has no body file`);

  // Gate on the server: a viewer without access never receives the full text.
  // Story pages are static, so everyone is treated as anonymous here; Phase 5
  // streams the body per viewer inside <Suspense> so members get the full text.
  const { teaser, truncated } = canReadFull(story, ANONYMOUS)
    ? { teaser: body, truncated: false }
    : splitTeaser(body, story.teaserParagraphs ?? DEFAULT_TEASER_PARAGRAPHS);

  return <StoryView story={story} body={teaser} truncated={truncated} published={published} regions={regions} timeline={timeline} />;
}
