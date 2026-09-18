import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { StatusLabel } from "@/components/admin/status-label";
import { StoryForm } from "@/components/admin/story-form";
import { getWriterOrRedirect } from "@/lib/auth/viewer";
import { contentBackend, getDeskContent } from "@/lib/content/backend";

export const metadata: Metadata = { title: "Edit story" };
export const instant = false;

const SAVED: Record<string, string> = {
  created: "Story created.",
  updated: "Changes saved.",
};

export default async function EditStoryPage({ params, searchParams }: PageProps<"/admin/stories/[id]/edit">) {
  const { id } = await params;
  if (!(await getWriterOrRedirect(`/admin/stories/${id}/edit`))) return <NotAWriter />;

  const desk = getDeskContent();
  const [story, body, stories, regions, timeline, query] = await Promise.all([
    desk.stories.getById(id),
    desk.stories.getBody(id),
    desk.stories.list({ status: "any", sort: "title" }),
    desk.world.getRegions(),
    desk.world.getTimeline(),
    searchParams,
  ]);
  if (!story) notFound();
  const saved = typeof query.saved === "string" ? SAVED[query.saved] : undefined;

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-display text-3xl font-medium">
          Edit <span className="italic">{story.title}</span>
        </h1>
        <p className="flex items-baseline gap-4">
          <StatusLabel status={story.status} />
          {story.status === "published" && (
            <Link href={`/stories/${story.slug}`} className="text-sm text-accent underline underline-offset-4">
              View on the site
            </Link>
          )}
        </p>
      </div>
      {saved && (
        <p role="status" className="mb-8 border-l-4 border-accent bg-surface px-4 py-3">
          {saved}
          {story.status !== "published"
            ? " Only writers can see it until it's published."
            : contentBackend() === "github"
              ? " It will be live in the library in a few minutes, once checked and deployed."
              : " It's live in the library."}
        </p>
      )}
      {/* Keyed by version so a saved story remounts the form with fresh values. */}
      <StoryForm
        key={story.updatedAt}
        story={story}
        body={body ?? ""}
        regions={regions}
        timeline={timeline}
        stories={stories.map(({ id, title, status }) => ({ id, title, status }))}
      />
    </div>
  );
}
