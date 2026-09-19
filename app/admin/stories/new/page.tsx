import type { Metadata } from "next";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { StoryForm } from "@/components/admin/story-form";
import { authorOptions, linkableStories } from "@/lib/admin/authors";
import { getViewer, getWriterOrRedirect } from "@/lib/auth/viewer";
import { getDeskContent } from "@/lib/content/backend";

export const metadata: Metadata = { title: "New story" };
export const instant = false;

export default async function NewStoryPage() {
  const writer = await getWriterOrRedirect("/admin/stories/new");
  if (!writer) return <NotAWriter />;
  const viewer = await getViewer();
  const authors = writer.role === "admin" ? await authorOptions(writer) : undefined;

  const desk = getDeskContent();
  const [stories, regions, timeline] = await Promise.all([desk.stories.list({ status: "any", sort: "title" }), desk.world.getRegions(), desk.world.getTimeline()]);

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl font-medium">New story</h1>
      <StoryForm regions={regions} timeline={timeline} stories={linkableStories(stories, viewer)} authors={authors} defaultAuthorId={writer.id} />
    </div>
  );
}
