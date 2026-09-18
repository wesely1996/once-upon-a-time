import type { Metadata } from "next";
import { Suspense } from "react";
import { MapExplorer } from "@/components/map/map-explorer";
import { getMaps } from "@/lib/content";
import { worldMapOf } from "@/lib/content/maps";
import { slugSchema } from "@/lib/content/schema";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Map",
  description: `The nations of ${siteConfig.world} and the tales set in each.`,
};

export default function MapPage({ searchParams }: PageProps<"/map">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-medium sm:text-5xl">The map of {siteConfig.world}</h1>
      {/* The fallback is the whole map without a selection, so the static shell is already useful. */}
      <Suspense fallback={<WorldExplorer />}>
        <SelectedRegion searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SelectedRegion({ searchParams }: Pick<PageProps<"/map">, "searchParams">) {
  const raw = (await searchParams).region;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return <WorldExplorer regionId={slugSchema.safeParse(value).success ? value : undefined} />;
}

async function WorldExplorer({ regionId }: { regionId?: string }) {
  return <MapExplorer map={worldMapOf(await getMaps())} selectedRegionId={regionId} />;
}
