import { type LonLat, mercatorY, MILES_PER_DEGREE, toRadians } from "@/shared/lib";

const MARGIN = 1.1; // a little more than the corridor, so its soft edge is never cut off

type Corners = [LonLat, LonLat, LonLat, LonLat];

export interface CorridorProjection {
  width: number;
  height: number;
  pixelsPerMile: number;
  /** Top-left, top-right, bottom-right, bottom-left, as MapLibre expects. */
  corners: Corners;
  project: (lon: number, lat: number) => [x: number, y: number];
}

/** Fits the corridor into a canvas, in Web Mercator like the map so the two line up. */
export function corridorProjection(routes: LonLat[][], radiusMi: number, maxSizePx: number): CorridorProjection {
  const { west, south, east, north } = corridorBox(routes, radiusMi);
  const top = mercatorY(north);
  const mercatorWidth = toRadians(east - west);
  const mercatorHeight = top - mercatorY(south);

  const scale = maxSizePx / Math.max(mercatorWidth, mercatorHeight);
  const milesPerDegreeLon = MILES_PER_DEGREE * Math.cos(toRadians((north + south) / 2));

  return {
    width: Math.round(mercatorWidth * scale),
    height: Math.round(mercatorHeight * scale),
    pixelsPerMile: (toRadians(1) * scale) / milesPerDegreeLon,
    corners: [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ],
    project: (lon, lat) => [toRadians(lon - west) * scale, (top - mercatorY(lat)) * scale],
  };
}

function corridorBox(routes: LonLat[][], radiusMi: number) {
  const box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity };

  for (const [lon, lat] of routes.flat()) {
    box.west = Math.min(box.west, lon);
    box.east = Math.max(box.east, lon);
    box.south = Math.min(box.south, lat);
    box.north = Math.max(box.north, lat);
  }

  const marginLat = (radiusMi / MILES_PER_DEGREE) * MARGIN;
  const marginLon = marginLat / Math.cos(toRadians(box.north + marginLat));

  return {
    west: box.west - marginLon,
    east: box.east + marginLon,
    south: box.south - marginLat,
    north: box.north + marginLat,
  };
}
