import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotAWriter } from "@/components/admin/not-a-writer";
import { NotYourStory } from "@/components/admin/not-your-story";
import { StatusLabel } from "@/components/admin/status-label";
import { StoryForm } from "@/components/admin/story-form";
import { StoryHistoryList } from "@/components/admin/story-history";
import { authorOptions, linkableStories } from "@/lib/admin/authors";
import { canEditStory } from "@/lib/auth/policy";
import { getViewer, getWriterOrRedirect } from "@/lib/auth/viewer";
import { getDeskContent, getStoryHistory } from "@/lib/content/backend";

export const metadata: Metadata = { title: "Edit story" };
export const instant = false;

const SAVED: Record<string, string> = {
  created: "Story created.",
  updated: "Changes saved.",
  restored: "Earlier version restored. The version it replaced is in the list below.",
};

const RESTORE_PROBLEMS: Record<string, string> = {
  conflict: "The story was changed after you opened this page, so nothing was restored. Look over the latest version, then try again.",
  invalid: "That version can't be restored as it is: something it refers to has changed (another story may now use its address). Nothing was restored.",
  missing: "That version is no longer kept, so nothing was restored.",
};

export default async function EditStoryPage({ params, searchParams }: PageProps<"/admin/stories/[id]/edit">) {
  const { id } = await params;
  const writer = await getWriterOrRedirect(`/admin/stories/${id}/edit`);
  if (!writer) return <NotAWriter />;
  const viewer = await getViewer();

  const desk = getDeskContent();
  const history = getStoryHistory();
  const [story, body, stories, regions, timeline, revisions, query] = await Promise.all([
    desk.stories.getById(id),
    desk.stories.getBody(id),
    desk.stories.list({ status: "any", sort: "title" }),
    desk.world.getRegions(),
    desk.world.getTimeline(),
    history ? history.list(id) : null,
    searchParams,
  ]);
  if (!story) notFound();
  if (!canEditStory(story, viewer)) return <NotYourStory authorName={story.authorName} />;
  const authors = writer.role === "admin" ? await authorOptions(writer) : undefined;
  const saved = typeof query.saved === "string" ? SAVED[query.saved] : undefined;
  const restoreProblem = typeof query.restore === "string" ? RESTORE_PROBLEMS[query.restore] : undefined;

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
          {story.status !== "published" ? " Only writers can see it until it's published." : " It's live in the library."}
        </p>
      )}
      {restoreProblem && (
        <p role="alert" className="mb-8 border-l-4 border-rubric bg-surface px-4 py-3">
          {restoreProblem}
        </p>
      )}
      {/* Keyed by version so a saved story remounts the form with fresh values. */}
      <StoryForm
        key={story.updatedAt}
        story={story}
        body={body ?? ""}
        regions={regions}
        timeline={timeline}
        stories={linkableStories(stories, viewer)}
        authors={authors}
        defaultAuthorId={writer.id}
      />
      {revisions && <StoryHistoryList story={story} revisions={revisions} />}
    </div>
  );
}
