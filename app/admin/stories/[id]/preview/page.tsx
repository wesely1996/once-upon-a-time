import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { NotYourStory } from "@/components/admin/not-your-story";
import { StoryBody } from "@/components/reader/story-body";
import { StoryView } from "@/components/reader/story-view";
import { canEditStory } from "@/lib/auth/policy";
import { getViewer, getWriterOrRedirect } from "@/lib/auth/viewer";
import { getDeskContent } from "@/lib/content/backend";

export const metadata: Metadata = { title: "Preview" };
export const instant = false;

/** The story exactly as readers will see it, including drafts. Its writer and admins only. */
export default async function PreviewStoryPage({ params }: PageProps<"/admin/stories/[id]/preview">) {
  const { id } = await params;
  if (!(await getWriterOrRedirect(`/admin/stories/${id}/preview`))) return <NotAWriter />;

  const desk = getDeskContent();
  const [story, body, published, regions, timeline] = await Promise.all([
    desk.stories.getById(id),
    desk.stories.getBody(id),
    desk.stories.list(),
    desk.world.getRegions(),
    desk.world.getTimeline(),
  ]);
  if (!story || body === null) notFound();
  if (!canEditStory(story, await getViewer())) return <NotYourStory authorName={story.authorName} />;

  const notice = (
    <p role="status" className="border-l-4 border-accent bg-surface px-4 py-3 text-base">
      {story.status === "published" ? "Preview of a published story." : `Preview of a ${story.status} story. Readers can't see it.`}{" "}
      {story.access === "members" && "Signed-in readers will see the full text; visitors see the first paragraphs. "}
      {story.access === "premium" && "Members will see the full text; others see the first paragraphs. "}
      <Link href={`/admin/stories/${story.id}/edit`} className="text-accent underline underline-offset-4">
        Back to editing
      </Link>
    </p>
  );

  return (
    <div className="-mx-4 -my-10 sm:-mx-6">
      <StoryView story={story} published={published} regions={regions} timeline={timeline} notice={notice}>
        <StoryBody source={body} />
      </StoryView>
    </div>
  );
}
