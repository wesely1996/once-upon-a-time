import { restoreStoryVersion } from "@/app/admin/actions";
import type { Story } from "@/lib/content";
import type { StoryRevision } from "@/lib/content/repository";

const savedFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

const statusWords: Record<Story["status"], string> = { draft: "a draft", published: "published", archived: "archived" };

/** What a revision had that the current story doesn't, in a few plain words. */
function differences(revision: Story, current: Story): string {
  const notes: string[] = [];
  if (revision.title !== current.title) notes.push(`titled “${revision.title}”`);
  if (revision.subtitle !== current.subtitle) notes.push(revision.subtitle ? `subtitled “${revision.subtitle}”` : "no subtitle");
  const words = revision.wordCount - current.wordCount;
  if (words !== 0) notes.push(`${Math.abs(words)} ${Math.abs(words) === 1 ? "word" : "words"} ${words > 0 ? "longer" : "shorter"}`);
  else notes.push(`${revision.wordCount} words`);
  if (revision.status !== current.status) notes.push(`${statusWords[revision.status]} at the time`);
  return notes.join(", ");
}

/**
 * Earlier versions of a story, newest first, each of which can be restored.
 * Restoring keeps the story's current status and adds the replaced version here.
 */
export function StoryHistoryList({ story, revisions }: { story: Story; revisions: StoryRevision[] }) {
  return (
    <section aria-labelledby="history-heading" className="mt-16 max-w-3xl border-t border-rule pt-8">
      <h2 id="history-heading" className="font-display text-lg font-medium">
        Earlier versions
      </h2>
      {revisions.length === 0 ? (
        <p className="mt-2 text-muted">None yet. Each time you save, the version it replaces is kept here.</p>
      ) : (
        <>
          <p className="mt-2 text-muted">
            The last {revisions.length === 1 ? "version" : `${revisions.length} versions`} before your latest save. Restoring
            one brings back its text and details; the story stays {statusWords[story.status]}.
          </p>
          <ol className="mt-6 divide-y divide-rule border-y border-rule">
            {revisions.map((revision) => (
              <li key={revision.savedAt} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 py-3">
                <p>
                  <time dateTime={revision.savedAt}>Saved {savedFormat.format(new Date(revision.savedAt))}</time>
                  <span className="block text-sm text-muted">{differences(revision.story, story)}</span>
                </p>
                <form action={restoreStoryVersion}>
                  <input type="hidden" name="storyId" value={story.id} />
                  <input type="hidden" name="savedAt" value={revision.savedAt} />
                  <input type="hidden" name="expectedUpdatedAt" value={story.updatedAt} />
                  <button
                    type="submit"
                    className="text-sm text-accent underline underline-offset-4 hover:opacity-80"
                    aria-label={`Restore the version saved ${savedFormat.format(new Date(revision.savedAt))}`}
                  >
                    Restore
                  </button>
                </form>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
