import type { Route } from "next";
import Link from "next/link";
import type { Region, RegionMap } from "@/lib/content";

interface WorldMapProps {
  map: RegionMap;
  regions: Region[];
  /** Where each region links to. Regions without an href aren't clickable. */
  hrefs: Partial<Record<string, Route>>;
  activeRegionId?: string;
  /** Story counts per region; regions with tales get a marker. */
  counts?: Record<string, number>;
  className?: string;
}

/**
 * The author's map artwork with clickable regions over it. The areas are
 * invisible: the artwork already draws the borders and names, so hovering or
 * focusing a region only raises a name tag, and regions with tales carry a
 * small marker. Pure server component: hover and focus are CSS.
 */
export function WorldMap({ map, regions, hrefs, activeRegionId, counts = {}, className = "" }: WorldMapProps) {
  const { width, height, src } = map.image;
  const regionById = new Map(regions.map((r) => [r.id, r]));
  // Type scales with the artwork so tags stay readable at any size.
  const type = width * 0.032;

  const shapes = map.regions.flatMap((shape) => {
    const region = regionById.get(shape.regionId);
    return region ? [{ ...shape, region, href: hrefs[shape.regionId], count: counts[shape.regionId] ?? 0 }] : [];
  });
  // The selected region is drawn last, so its tag sits above its neighbours.
  const ordered = [...shapes].sort((a, b) => Number(a.region.id === activeRegionId) - Number(b.region.id === activeRegionId));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="group"
      aria-label={`Map of ${map.title}. Choose a region to see its tales.`}
      // Detail maps' areas only approximate the artwork's dashed borders, so they get tags but no colour wash.
      className={`region-map mx-auto block h-auto w-auto max-w-full ${map.regionId ? "no-wash" : ""} ${className}`}
      style={{ "--map-type": `${type}px` } as React.CSSProperties}
    >
      <image href={src} width={width} height={height} className="map-art" aria-hidden />

      {ordered.map(({ regionId, path, labelAt, region, href, count }) => {
        const style = { "--region": region.color ?? "var(--accent)" } as React.CSSProperties;
        if (!href) {
          return (
            <g key={regionId} className="map-area" style={style} aria-hidden>
              <path d={path} />
            </g>
          );
        }
        return (
          // Dozens of areas per map: prefetching every one would render as many pages on the server.
          <Link
            key={regionId}
            href={href}
            prefetch={false}
            className="map-area"
            style={style}
            aria-label={count > 0 ? `${region.name}, ${talesLabel(count)}` : region.name}
            aria-current={activeRegionId === region.id ? "true" : undefined}
          >
            <path d={path} />
            <NameTag name={region.name} at={labelAt} size={type} />
          </Link>
        );
      })}

      {/* Markers for regions with tales sit on top and never block clicks. */}
      <g aria-hidden className="pointer-events-none">
        {shapes
          .filter((s) => s.count > 0 && s.region.id !== activeRegionId)
          .map(({ regionId, labelAt, count }) => (
            <TalesMarker key={regionId} count={count} at={labelAt} size={type} />
          ))}
      </g>
    </svg>
  );
}

function talesLabel(count: number) {
  return count === 1 ? "1 tale" : `${count} tales`;
}

/** Name tag shown on hover, focus, or for the selected region. */
function NameTag({ name, at: [x, y], size }: { name: string; at: [number, number]; size: number }) {
  // Approximate text width for the backing plate (the display serif averages ~0.52em).
  const w = name.length * size * 0.52 + size * 1.4;
  const h = size * 1.9;
  return (
    <g className="map-tag" aria-hidden>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} />
      <text x={x} y={y} dy="0.35em" textAnchor="middle" fontSize={size}>
        {name}
      </text>
    </g>
  );
}

function TalesMarker({ count, at: [x, y], size }: { count: number; at: [number, number]; size: number }) {
  const text = talesLabel(count);
  const s = size * 0.78;
  const w = text.length * s * 0.5 + s * 1.2;
  const h = s * 1.7;
  const top = y + size * 1.2;
  return (
    <g className="map-marker">
      <rect x={x - w / 2} y={top} width={w} height={h} rx={h / 2} />
      <text x={x} y={top + h / 2} dy="0.35em" textAnchor="middle" fontSize={s}>
        {text}
      </text>
    </g>
  );
}
