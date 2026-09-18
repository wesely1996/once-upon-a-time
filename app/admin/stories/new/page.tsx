import type { Metadata } from "next";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { StoryForm } from "@/components/admin/story-form";
import { getWriterOrRedirect } from "@/lib/auth/viewer";
import { getRegions, getTimeline, listStories } from "@/lib/content";

export const metadata: Metadata = { title: "New story" };
export const instant = false;

export default async function NewStoryPage() {
  if (!(await getWriterOrRedirect("/admin/stories/new"))) return <NotAWriter />;

  const [stories, regions, timeline] = await Promise.all([listStories({ status: "any", sort: "title" }), getRegions(), getTimeline()]);

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl font-medium">New story</h1>
      <StoryForm regions={regions} timeline={timeline} stories={stories.map(({ id, title, status }) => ({ id, title, status }))} />
    </div>
  );
}
