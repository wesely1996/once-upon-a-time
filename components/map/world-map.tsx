import type { Route } from "next";
import Link from "next/link";
import type { Region, WorldMap as WorldMapData } from "@/lib/content";

interface WorldMapProps {
  /** Unique per page; namespaces the SVG filter. */
  id: string;
  map: WorldMapData;
  regions: Region[];
  /** Where each region links to. Regions without an href render as plain shapes. */
  hrefs: Partial<Record<string, Route>>;
  activeRegionId?: string;
  /** Story counts per region, shown under the labels. */
  counts?: Record<string, number>;
  className?: string;
}

/** Concentric coastline rings, drawn as wide strokes under the land (atlas "water-lining"). */
const WATER_RINGS = [46, 30, 16];

export function WorldMap({ id, map, regions, hrefs, activeRegionId, counts, className = "" }: WorldMapProps) {
  const regionById = new Map(regions.map((r) => [r.id, r]));
  const filterId = `${id}-coast`;
  // Parents first so sub-regions (drawn later) sit on top of them.
  const shapes = [...map.regions].sort(
    (a, b) => Number(Boolean(regionById.get(a.regionId)?.parentId)) - Number(Boolean(regionById.get(b.regionId)?.parentId)),
  );

  return (
    <svg
      viewBox={map.viewBox}
      role="group"
      aria-label="Map of Vermunt. Choose a region to see its stories."
      className={`world-map block h-auto w-full ${className}`}
    >
      <defs>
        <filter id={filterId} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="3" seed="11" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="16" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>

      <rect width="100%" height="100%" fill="var(--sea)" />

      <g filter={`url(#${filterId})`}>
        <g aria-hidden fill="none" strokeLinejoin="round">
          {WATER_RINGS.map((width) => (
            <g key={width}>
              {map.regions.map((shape) => (
                <path key={shape.regionId} d={shape.path} stroke="var(--land-stroke)" strokeOpacity={0.45} strokeWidth={width} />
              ))}
              {map.regions.map((shape) => (
                <path key={shape.regionId} d={shape.path} stroke="var(--sea)" strokeWidth={width - 2.5} />
              ))}
            </g>
          ))}
        </g>

        {shapes.map((shape) => {
          const region = regionById.get(shape.regionId);
          const href = hrefs[shape.regionId];
          const style = { "--region": region?.color ?? "var(--muted)" } as React.CSSProperties;
          const path = <path d={shape.path} />;
          if (!region || !href) {
            return (
              <g key={shape.regionId} className="map-region" style={style} aria-hidden>
                {path}
              </g>
            );
          }
          const count = counts?.[region.id];
          return (
            <Link
              key={shape.regionId}
              href={href}
              className="map-region"
              style={style}
              aria-current={activeRegionId === region.id ? "true" : undefined}
              aria-label={count === undefined ? region.name : `${region.name}, ${storiesLabel(count)}`}
            >
              {path}
            </Link>
          );
        })}
      </g>

      <g aria-hidden className="pointer-events-none">
        {shapes.map((shape) => {
          const region = regionById.get(shape.regionId);
          if (!region) return null;
          const isCity = Boolean(region.parentId);
          const [x, y] = shape.labelAt;
          const count = counts?.[region.id];
          return (
            <g key={shape.regionId}>
              {isCity && <circle cx={x} cy={y - 70} r={5.5} fill="var(--text)" stroke="var(--bg)" strokeWidth={2} />}
              <text
                x={x}
                y={y}
                textAnchor="middle"
                className="map-label"
                fontSize={isCity ? 22 : 28}
                fontStyle={isCity ? "italic" : undefined}
              >
                {region.name.replace(/^The /, "")}
              </text>
              {count !== undefined && (
                <text x={x} y={y + 24} textAnchor="middle" className="map-count" fontSize={19}>
                  {storiesLabel(count)}
                </text>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function storiesLabel(count: number) {
  if (count === 0) return "no tales yet";
  return count === 1 ? "1 tale" : `${count} tales`;
}
