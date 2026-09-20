import Image from "next/image";
import Link from "next/link";
import type { Region, WorldEntry } from "@/lib/content";
import { worldEntryHref } from "@/lib/content/world";

/** One character, place or thing in a list: portrait, name, where it belongs, and a line about it. */
export function WorldEntryCard({ entry, regions }: { entry: WorldEntry; regions: Region[] }) {
  const region = regions.find((r) => r.id === entry.regionId);
  return (
    <article className="group relative flex gap-4 rounded-r-md border-l-[6px] border-rule bg-surface py-4 pr-5 pl-4 transition-colors hover:bg-[color-mix(in_oklab,var(--surface)_70%,var(--rule))]">
      {entry.image && (
        <Image
          src={entry.image.src}
          alt={entry.image.alt}
          width={entry.image.width}
          height={entry.image.height}
          sizes="4rem"
          className="size-16 shrink-0 rounded-sm object-cover"
        />
      )}
      <div className="min-w-0">
        <h3 className="font-display text-xl leading-tight font-medium">
          <Link
            href={worldEntryHref(entry)}
            className="after:absolute after:inset-0 after:content-[''] group-hover:text-accent focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent"
          >
            {entry.name}
          </Link>
        </h3>
        {region && <p className="text-sm text-muted">{region.name}</p>}
        {entry.summary && <p className="mt-1 max-w-prose leading-relaxed text-pretty">{entry.summary}</p>}
      </div>
    </article>
  );
}
