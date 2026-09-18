import Link from "next/link";
import { splitYear } from "@/lib/content/format";
import { linkKindLabels, type ResolvedLink } from "@/lib/content/links";
import type { Region, Timeline } from "@/lib/content";

interface LinkedStoriesProps {
  outgoing: ResolvedLink[];
  backlinks: ResolvedLink[];
  regions: Region[];
  timeline: Timeline;
}

export function LinkedStories({ outgoing, backlinks, regions, timeline }: LinkedStoriesProps) {
  const links = [...outgoing, ...backlinks];
  if (links.length === 0) return null;

  return (
    <section aria-labelledby="connected-tales" className="mt-20 border-t border-rule pt-8">
      <h2 id="connected-tales" className="font-display text-2xl font-medium">
        Connected tales
      </h2>
      <ul className="mt-5 space-y-5">
        {links.map((link) => {
          const region = regions.find((r) => r.id === link.story.regionId);
          const year = splitYear(link.story.timeline.year, timeline);
          return (
            <li key={link.story.id} className="border-l-4 pl-4" style={{ borderColor: region?.color ?? "var(--rule)" }}>
              <p className="text-sm text-muted">{linkKindLabels[link.kind]}</p>
              <Link href={`/stories/${link.story.slug}`} className="font-display text-xl leading-snug hover:text-accent">
                {link.story.title}
              </Link>
              <p className="text-sm text-muted">
                <span className="years">
                  {year.value} {year.suffix}
                </span>
                {region && `, ${region.name}`}
              </p>
              {link.note && <p className="mt-1 text-base italic">{link.note}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
