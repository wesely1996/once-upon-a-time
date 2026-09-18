import Link from "next/link";
import { siteConfig } from "@/lib/site";
import type { Story } from "@/lib/content";

/** Previous / next story in world chronology. */
export function StoryNav({ previous, next }: { previous: Story | null; next: Story | null }) {
  if (!previous && !next) return null;

  return (
    <nav aria-label="Chronology" className="mt-12 grid grid-cols-2 gap-4 border-t border-border pt-8 text-sm">
      <div>
        {previous && (
          <Link href={`/stories/${previous.slug}`} className="group block">
            <span className="text-muted">← Earlier in {siteConfig.world}</span>
            <span className="mt-1 block text-base group-hover:text-accent">{previous.title}</span>
          </Link>
        )}
      </div>
      <div className="text-right">
        {next && (
          <Link href={`/stories/${next.slug}`} className="group block">
            <span className="text-muted">Later in {siteConfig.world} →</span>
            <span className="mt-1 block text-base group-hover:text-accent">{next.title}</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
