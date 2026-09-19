import Image from "next/image";
import Link from "next/link";
import { PremiumBadge } from "@/components/reader/premium-badge";
import { splitYear } from "@/lib/content/format";
import type { Region, Story, Timeline } from "@/lib/content";

interface CatalogueCardProps {
  story: Story;
  regions: Region[];
  timeline: Timeline;
  headingLevel?: "h2" | "h3";
}

/**
 * A library catalogue card: the spine carries the region's colour, the
 * in-world year leads, because chronology is how Vermunt is shelved.
 */
export function CatalogueCard({ story, regions, timeline, headingLevel: Heading = "h2" }: CatalogueCardProps) {
  const region = regions.find((r) => r.id === story.regionId);
  const era = timeline.eras.find((e) => e.id === story.timeline.eraId);
  const year = splitYear(story.timeline.year, timeline);

  return (
    <article
      className="group relative grid grid-cols-[4.25rem_1fr] gap-x-4 rounded-r-md border-l-[6px] bg-surface py-5 pr-5 pl-4 transition-colors hover:bg-[color-mix(in_oklab,var(--surface)_70%,var(--rule))] sm:grid-cols-[5.5rem_1fr] sm:gap-x-6 sm:pl-5"
      style={{ borderLeftColor: region?.color ?? "var(--rule)" }}
    >
      <p className="text-right">
        <span className="years block font-display text-3xl leading-none sm:text-4xl">{year.value}</span>
        <span className="mt-1 block text-xs text-muted">{year.suffix}</span>
      </p>

      <div className={story.cover ? "sm:grid sm:grid-cols-[1fr_6rem] sm:gap-x-6" : undefined}>
        <div className="min-w-0">
          <p className="text-sm text-muted">
            {region?.name ?? story.regionId}
            {era && <span className="italic">, {era.name.replace(/^The /, "the ")}</span>}
          </p>
          <Heading className="mt-1 font-display text-2xl leading-tight font-medium text-balance">
            <Link
              href={`/stories/${story.slug}`}
              className="after:absolute after:inset-0 after:content-[''] group-hover:text-accent focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent"
            >
              {story.title}
            </Link>
          </Heading>
          <p className="mt-2 max-w-prose leading-relaxed text-pretty">{story.subtitle ?? story.excerpt}</p>
          <p className="mt-3 flex flex-wrap gap-x-4 text-sm text-muted">
            {story.authorName && <span>By {story.authorName}</span>}
            <span>{story.readingMinutes} min read</span>
            {story.access === "premium" && <PremiumBadge />}
          </p>
        </div>
        {story.cover && (
          <Image
            src={story.cover.src}
            alt={story.cover.alt}
            width={story.cover.width}
            height={story.cover.height}
            sizes="6rem"
            className="mt-4 hidden aspect-[2/3] w-24 rounded-sm object-cover sm:mt-0 sm:block"
            style={
              story.cover.focalPoint
                ? { objectPosition: `${story.cover.focalPoint.x * 100}% ${story.cover.focalPoint.y * 100}%` }
                : undefined
            }
          />
        )}
      </div>
    </article>
  );
}
