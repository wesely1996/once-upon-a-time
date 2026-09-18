import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapExplorer } from "@/components/map/map-explorer";
import { getMaps, getRegions, type RegionMap } from "@/lib/content";
import { slugSchema } from "@/lib/content/schema";
import { siteConfig } from "@/lib/site";

// Every detail map is prerendered below; an unknown one is a real 404.
export const instant = false;

export async function generateStaticParams() {
  const maps = await getMaps();
  return maps.filter((m) => m.regionId).map((m) => ({ mapId: m.id }));
}

async function getDetailMap(mapId: string) {
  const maps = await getMaps();
  return maps.find((m) => m.id === mapId && m.regionId) ?? null;
}

export async function generateMetadata({ params }: PageProps<"/map/[mapId]">): Promise<Metadata> {
  const map = await getDetailMap((await params).mapId);
  return map ? { title: `Map of ${map.title}`, description: `The provinces of ${map.title} and the tales set in each.` } : {};
}

export default async function DetailMapPage({ params, searchParams }: PageProps<"/map/[mapId]">) {
  const map = await getDetailMap((await params).mapId);
  if (!map) notFound();
  const region = (await getRegions()).find((r) => r.id === map.regionId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <Link href={`/map?region=${map.regionId}`} className="text-muted hover:text-accent">
        The map of {siteConfig.world}
      </Link>
      <h1 className="mt-2 font-display text-4xl font-medium sm:text-5xl">The map of {region?.name ?? map.title}</h1>
      <Suspense fallback={<MapExplorer map={map} />}>
        <SelectedProvince map={map} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SelectedProvince({
  map,
  searchParams,
}: { map: RegionMap } & Pick<PageProps<"/map/[mapId]">, "searchParams">) {
  const raw = (await searchParams).region;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return <MapExplorer map={map} selectedRegionId={slugSchema.safeParse(value).success ? value : undefined} />;
}
