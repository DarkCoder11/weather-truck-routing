import type { LonLat } from "@/shared/lib";

import type { CorridorProjection } from "./corridorProjection";

const FADE_STEPS = 24;
const SOFT_EDGE = 0.6; // share of the corridor's width that fades out

/**
 * Opacity of every pixel: solid on the road, fading to nothing at the edge of the corridor.
 * The routes are stroked from wide and dark to narrow and bright, then read back as numbers.
 */
export function corridorFade(
  context: CanvasRenderingContext2D,
  routes: LonLat[][],
  { width, height, pixelsPerMile, project }: CorridorProjection,
  radiusMi: number,
): Uint8Array {
  const lines = routes.map((route) => toPath(route, project));
  const fullWidth = 2 * radiusMi * pixelsPerMile;

  context.fillStyle = "#000";
  context.fillRect(0, 0, width, height);
  context.lineJoin = "round";
  context.lineCap = "round";

  for (let step = 1; step <= FADE_STEPS; step++) {
    const brightness = Math.round((step / FADE_STEPS) * 255);

    context.strokeStyle = `rgb(${brightness}, 0, 0)`;
    context.lineWidth = fullWidth * (1 - (SOFT_EDGE * (step - 1)) / FADE_STEPS);
    lines.forEach((line) => context.stroke(line));
  }

  const { data } = context.getImageData(0, 0, width, height);

  return Uint8Array.from({ length: width * height }, (_, pixel) => data[pixel * 4]);
}

function toPath(route: LonLat[], project: CorridorProjection["project"]): Path2D {
  const path = new Path2D();
  route.forEach(([lon, lat]) => path.lineTo(...project(lon, lat)));

  return path;
}
