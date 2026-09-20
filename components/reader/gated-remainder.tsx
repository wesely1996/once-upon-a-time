import { canReadFull } from "@/lib/auth/policy";
import { getViewer } from "@/lib/auth/viewer";
import { getStoryBody, type Story } from "@/lib/content";
import { DEFAULT_TEASER_PARAGRAPHS, splitStory } from "@/lib/content/teaser";
import { AccessGate } from "./access-gate";
import { StoryBody } from "./story-body";

/**
 * Everything after the teaser of a members' or premium story, decided per
 * reader. Reads the session, so it streams inside <Suspense> while the rest of
 * the page is a static shell. The text is fetched only after access is
 * confirmed: a reader without access never receives it, not even in the page's
 * payload.
 */
export async function GatedRemainder({ story }: { story: Story }) {
  const viewer = await getViewer();
  if (!canReadFull(story, viewer)) {
    return <AccessGate slug={story.slug} access={story.access} signedIn={viewer.kind === "user"} />;
  }
  const body = await getStoryBody(story.id);
  if (body === null) return null;
  const { rest } = splitStory(body, story.teaserParagraphs ?? DEFAULT_TEASER_PARAGRAPHS);
  return <StoryBody source={rest} continued />;
}

/** Shown while the reader's access is checked (a moment at most). */
export function GatedRemainderPending() {
  return (
    <p aria-live="polite" className="mt-6 text-center text-base text-muted italic">
      Turning the page…
    </p>
  );
}
