import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StoryBody } from "@/components/reader/story-body";
import { getRegions, getWorldEntryBody, getWorldEntryBySlug, listWorldEntries } from "@/lib/content";
import { worldKindByPath, worldKindOf } from "@/lib/content/world";

// Every published entry is prerendered below, and saves refresh these pages, so
// an unknown address is always a 404 with a real status code.
export const instant = false;

export async function generateStaticParams() {
  const entries = await listWorldEntries();
  // Cache Components needs at least one path to check the route with.
  if (entries.length === 0) return [{ kind: "characters", slug: "nobody-yet" }];
  return entries.map((entry) => ({ kind: worldKindOf(entry.kind).path, slug: entry.slug }));
}

async function getEntry(kindPath: string, slug: string) {
  const info = worldKindByPath(kindPath);
  if (!info) return null;
  const entry = await getWorldEntryBySlug(slug);
  return entry && entry.status === "published" && entry.kind === info.kind ? entry : null;
}

export async function generateMetadata({ params }: PageProps<"/world/[kind]/[slug]">): Promise<Metadata> {
  const { kind, slug } = await params;
  const entry = await getEntry(kind, slug);
  if (!entry) return {};
  return { title: entry.name, description: entry.summary };
}

export default async function WorldEntryPage({ params }: PageProps<"/world/[kind]/[slug]">) {
  const { kind, slug } = await params;
  const entry = await getEntry(kind, slug);
  if (!entry) notFound();

  const info = worldKindOf(entry.kind);
  const [body, regions] = await Promise.all([getWorldEntryBody(entry.id), getRegions()]);
  const region = regions.find((r) => r.id === entry.regionId);

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <Link href={`/world/${info.path}`} className="text-muted hover:text-accent">
        {info.title}
      </Link>

      <header className="mt-6 flex flex-wrap items-start gap-6">
        {entry.image && (
          <Image
            src={entry.image.src}
            alt={entry.image.alt}
            width={entry.image.width}
            height={entry.image.height}
            sizes="10rem"
            className="size-40 rounded-md border border-rule object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl font-medium text-balance">{entry.name}</h1>
          {entry.summary && <p className="mt-3 max-w-prose text-lg leading-relaxed text-muted">{entry.summary}</p>}
          <p className="mt-3 text-base text-muted">
            {info.title.replace(/s$/, "")}
            {region && (
              <>
                {" of "}
                <Link href={`/map?region=${region.id}`} className="underline decoration-rule underline-offset-4 hover:text-accent">
                  {region.name}
                </Link>
              </>
            )}
            .
          </p>
        </div>
      </header>

      {body && (
        <div className="mt-10">
          <StoryBody source={body} continued />
        </div>
      )}
    </div>
  );
}
