import type { Metadata } from "next";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { StoryForm } from "@/components/admin/story-form";
import { getWriterOrRedirect } from "@/lib/auth/viewer";
import { getDeskContent } from "@/lib/content/backend";

export const metadata: Metadata = { title: "New story" };
export const instant = false;

export default async function NewStoryPage() {
  if (!(await getWriterOrRedirect("/admin/stories/new"))) return <NotAWriter />;

  const desk = getDeskContent();
  const [stories, regions, timeline] = await Promise.all([desk.stories.list({ status: "any", sort: "title" }), desk.world.getRegions(), desk.world.getTimeline()]);

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl font-medium">New story</h1>
      <StoryForm regions={regions} timeline={timeline} stories={stories.map(({ id, title, status }) => ({ id, title, status }))} />
    </div>
  );
}
