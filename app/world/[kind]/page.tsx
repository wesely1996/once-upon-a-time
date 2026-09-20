import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorldEntryCard } from "@/components/world/entry-card";
import { getRegions, listWorldEntries } from "@/lib/content";
import { WORLD_KINDS, worldKindByPath } from "@/lib/content/world";
import { siteConfig } from "@/lib/site";

export async function generateStaticParams() {
  return WORLD_KINDS.map(({ path }) => ({ kind: path }));
}

export async function generateMetadata({ params }: PageProps<"/world/[kind]">): Promise<Metadata> {
  const info = worldKindByPath((await params).kind);
  if (!info) return {};
  return { title: info.title, description: `The ${info.many} of ${siteConfig.world}.` };
}

export default async function WorldKindPage({ params }: PageProps<"/world/[kind]">) {
  const info = worldKindByPath((await params).kind);
  if (!info) notFound();

  const [entries, regions] = await Promise.all([listWorldEntries({ kind: info.kind }), getRegions()]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <Link href="/world" className="text-muted hover:text-accent">
        The World
      </Link>
      <h1 className="mt-6 font-display text-4xl font-medium">{info.title}</h1>
      <p className="mt-3 text-muted">
        {entries.length === 0
          ? `No ${info.many} have been written down yet.`
          : `${entries.length} ${entries.length === 1 ? info.one : info.many} of ${siteConfig.world}.`}
      </p>
      <ul className="mt-8 space-y-3">
        {entries.map((entry) => (
          <li key={entry.id}>
            <WorldEntryCard entry={entry} regions={regions} />
          </li>
        ))}
      </ul>
    </div>
  );
}
