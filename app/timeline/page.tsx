import type { Metadata } from "next";
import Link from "next/link";
import { PremiumBadge } from "@/components/reader/premium-badge";
import { getRegions, getTimeline, listStories } from "@/lib/content";
import { splitYear } from "@/lib/content/format";
import { formatEraSpan, groupStoriesByEra } from "@/lib/content/stats";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Timeline",
  description: `The history of ${siteConfig.world}, age by age, and the tales told in each.`,
};

export default async function TimelinePage() {
  const [stories, regions, timeline] = await Promise.all([listStories(), getRegions(), getTimeline()]);
  const regionById = new Map(regions.map((r) => [r.id, r]));

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">The timeline</h1>
      <p className="mt-3 max-w-prose text-muted">
        Years are counted in the {timeline.calendarName}
        {timeline.yearSuffix && ` (${timeline.yearSuffix})`}, from the night the sky broke.
      </p>

      <div className="mt-12 space-y-16">
        {groupStoriesByEra(stories, timeline).map(({ era, stories: eraStories }) => (
          <section key={era.id} id={era.id} aria-labelledby={`${era.id}-title`} className="scroll-mt-6 md:grid md:grid-cols-[15rem_1fr] md:gap-12">
            <header className="md:sticky md:top-6 md:self-start">
              <h2 id={`${era.id}-title`} className="font-display text-2xl font-medium">
                {era.name}
              </h2>
              <p className="years mt-1 italic text-muted">{formatEraSpan(era, timeline)}</p>
              {era.description && <p className="mt-3 text-[0.95rem] leading-relaxed">{era.description}</p>}
            </header>

            {eraStories.length > 0 ? (
              <ol className="mt-6 border-l border-rule md:mt-1">
                {eraStories.map((story) => {
                  const region = regionById.get(story.regionId);
                  const year = splitYear(story.timeline.year, timeline);
                  return (
                    <li key={story.id} className="relative pb-10 pl-8 last:pb-0">
                      <span
                        aria-hidden
                        className="absolute top-3 -left-[6.5px] h-3 w-3 rounded-full border-2 border-bg"
                        style={{ background: region?.color ?? "var(--muted)" }}
                      />
                      <p className="flex items-baseline gap-3">
                        <span className="years font-display text-3xl leading-none">{year.value}</span>
                        <span className="text-sm text-muted">
                          {year.suffix}
                          {story.timeline.label && !story.timeline.label.includes(String(Math.abs(story.timeline.year)))
                            ? `, ${story.timeline.label}`
                            : ""}
                        </span>
                      </p>
                      <h3 className="mt-2 font-display text-xl leading-snug font-medium">
                        <Link href={`/stories/${story.slug}`} className="hover:text-accent">
                          {story.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-sm text-muted">
                        {region && (
                          <Link href={`/map?region=${region.id}`} className="hover:text-accent">
                            {region.name}
                          </Link>
                        )}
                        {story.access === "premium" && <PremiumBadge className="ml-3" />}
                      </p>
                      {story.subtitle && <p className="mt-2 max-w-prose leading-relaxed">{story.subtitle}</p>}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="mt-6 text-muted italic md:mt-1">No tales from this age yet.</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
