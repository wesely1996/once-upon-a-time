import type { Metadata } from "next";
import Link from "next/link";
import { WorldEntryCard } from "@/components/world/entry-card";
import { getRegions, listWorldEntries } from "@/lib/content";
import { WORLD_KINDS } from "@/lib/content/world";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "The World",
  description: `The people and places of ${siteConfig.world}: who walks its roads, and where the tales are set.`,
};

export default async function WorldPage() {
  const [entries, regions] = await Promise.all([listWorldEntries(), getRegions()]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">The World</h1>
      <p className="mt-4 max-w-prose text-lg leading-relaxed">
        Who walks the roads of {siteConfig.world}, and the places the tales pass through. Stories point here, and these
        pages point back.
      </p>

      {WORLD_KINDS.map(({ kind, path, title, many }) => {
        const of = entries.filter((entry) => entry.kind === kind);
        return (
          <section key={kind} aria-labelledby={`${path}-heading`} className="mt-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-rule pb-2">
              <h2 id={`${path}-heading`} className="font-display text-2xl font-medium">
                {title}
              </h2>
              {of.length > 0 && (
                <Link href={`/world/${path}`} className="text-accent underline underline-offset-4">
                  All {of.length} {of.length === 1 ? many.replace(/s$/, "") : many}
                </Link>
              )}
            </div>
            {of.length === 0 ? (
              <p className="mt-4 text-muted">Nothing written down yet.</p>
            ) : (
              <ul className="mt-6 space-y-3">
                {of.slice(0, 6).map((entry) => (
                  <li key={entry.id}>
                    <WorldEntryCard entry={entry} regions={regions} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
