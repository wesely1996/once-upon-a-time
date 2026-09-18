import Link from "next/link";
import { splitYear } from "@/lib/content/format";
import type { Story, Timeline } from "@/lib/content";

/** Previous / next story in world chronology. The arrows carry the direction. */
export function StoryNav({ previous, next, timeline }: { previous: Story | null; next: Story | null; timeline: Timeline }) {
  if (!previous && !next) return null;

  const when = (story: Story) => {
    const year = splitYear(story.timeline.year, timeline);
    return `${year.value} ${year.suffix}`;
  };

  return (
    <nav aria-label="Earlier and later tales" className="mt-12 grid grid-cols-2 gap-6 border-t border-rule pt-8 text-base">
      <div>
        {previous && (
          <Link href={`/stories/${previous.slug}`} rel="prev" className="group block">
            <span className="text-sm text-muted">
              <span aria-hidden>← </span>Earlier, <span className="years">{when(previous)}</span>
            </span>
            <span className="mt-1 block font-display text-lg leading-snug group-hover:text-accent">{previous.title}</span>
          </Link>
        )}
      </div>
      <div className="text-right">
        {next && (
          <Link href={`/stories/${next.slug}`} rel="next" className="group block">
            <span className="text-sm text-muted">
              Later, <span className="years">{when(next)}</span>
              <span aria-hidden> →</span>
            </span>
            <span className="mt-1 block font-display text-lg leading-snug group-hover:text-accent">{next.title}</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
