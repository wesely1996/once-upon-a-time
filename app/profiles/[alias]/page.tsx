import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogueCard } from "@/components/library/catalogue-card";
import { getRegions, getTimeline, listStories } from "@/lib/content";
import { getProfileByAlias } from "@/lib/users/public";

// The profile comes from the accounts store, by an alias only its owner can hold.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/profiles/[alias]">): Promise<Metadata> {
  const profile = await getProfileByAlias((await params).alias.toLowerCase());
  if (!profile) return {};
  return { title: profile.name, description: profile.bio ?? `Tales of Vermunt written by ${profile.name}.` };
}

export default async function ProfilePage({ params }: PageProps<"/profiles/[alias]">) {
  const profile = await getProfileByAlias((await params).alias.toLowerCase());
  if (!profile) notFound();

  const [stories, regions, timeline] = await Promise.all([listStories({ sort: "newest" }), getRegions(), getTimeline()]);
  const theirs = stories.filter((story) => story.authorId === profile.id);

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <header className="flex flex-wrap items-center gap-6">
        {profile.image && (
          <Image
            src={profile.image}
            alt=""
            width={96}
            height={96}
            unoptimized
            className="size-24 rounded-full border border-rule object-cover"
          />
        )}
        <div>
          <h1 className="font-display text-4xl font-medium">{profile.name}</h1>
          <p className="mt-1 text-muted">
            @{profile.alias}
            {profile.writes && <span> · writes for Vermunt</span>}
          </p>
        </div>
      </header>

      {profile.bio && <p className="mt-8 max-w-prose leading-relaxed whitespace-pre-line">{profile.bio}</p>}

      <section aria-labelledby="their-tales" className="mt-12">
        <h2 id="their-tales" className="font-display text-2xl font-medium">
          {theirs.length === 1 ? "One tale" : `${theirs.length || "No"} tales`}
        </h2>
        {theirs.length === 0 ? (
          <p className="mt-3 text-muted">
            Nothing published yet.{" "}
            <Link href="/stories" className="text-accent underline underline-offset-4">
              Browse the library
            </Link>
            .
          </p>
        ) : (
          <ol className="mt-6 space-y-4">
            {theirs.map((story) => (
              <li key={story.id}>
                <CatalogueCard story={story} regions={regions} timeline={timeline} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
