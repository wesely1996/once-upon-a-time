import Link from "next/link";
import { siteConfig } from "@/lib/site";
import { linkKindLabels, type ResolvedLink } from "@/lib/content/links";

interface LinkedStoriesProps {
  outgoing: ResolvedLink[];
  backlinks: ResolvedLink[];
}

export function LinkedStories({ outgoing, backlinks }: LinkedStoriesProps) {
  const links = [...outgoing, ...backlinks];
  if (links.length === 0) return null;

  return (
    <section aria-labelledby="linked-stories" className="mt-16 border-t border-border pt-8">
      <h2 id="linked-stories" className="text-sm uppercase tracking-[0.2em] text-muted">
        Threads through {siteConfig.world}
      </h2>
      <ul className="mt-4 space-y-4">
        {links.map((link) => (
          <li key={link.story.id}>
            <p className="text-sm text-muted">{linkKindLabels[link.kind]}</p>
            <Link href={`/stories/${link.story.slug}`} className="text-lg hover:text-accent">
              {link.story.title}
            </Link>
            {link.note && <p className="text-sm text-muted">{link.note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
