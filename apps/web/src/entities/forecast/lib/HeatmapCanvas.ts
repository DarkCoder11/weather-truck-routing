import type { LonLat } from "@/shared/lib";

import type { Heatmap, HeatLayer } from "../model/types";
import { COLOR_RAMP, rampOffset } from "./colorRamp";
import { corridorFade } from "./corridorFade";
import { corridorProjection } from "./corridorProjection";
import { NEIGHBORS, type PixelWeights, pointWeights } from "./pointWeights";
import { valuesAt } from "./valuesAt";

const MAX_SIZE_PX = 420; // the GPU smooths the upscaling, so more pixels add nothing

/**
 * Draws the corridor forecast onto a small canvas that the map stretches over the area.
 *
 * Which forecast points feed each pixel never changes during a trip, so that is worked
 * out once. A new hour or layer then only blends numbers, which takes a millisecond or two.
 */
export class HeatmapCanvas {
  readonly canvas = document.createElement("canvas");
  readonly corners: [LonLat, LonLat, LonLat, LonLat];

  private readonly context: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly weights: PixelWeights;

  constructor(
    private readonly heatmap: Heatmap,
    routes: LonLat[][],
  ) {
    const projection = corridorProjection(routes, heatmap.radius_mi, MAX_SIZE_PX);
    const { width, height, corners, project } = projection;

    this.corners = corners;
    this.canvas.width = width;
    this.canvas.height = height;
    this.context = this.canvas.getContext("2d", { willReadFrequently: true })!;
    this.image = this.context.createImageData(width, height);

    const fade = corridorFade(this.context, routes, projection, heatmap.radius_mi);
    const positions = heatmap.points.map(([lat, lon]) => project(lon, lat));
    this.weights = pointWeights(positions, fade, width);
  }

  draw(layer: HeatLayer, hour: number): void {
    const { pixels, fades } = this.weights;
    const { data } = this.image;
    const values = valuesAt(this.heatmap.layers[layer], hour);

    for (let i = 0; i < pixels.length; i++) {
      const color = rampOffset(this.severityAt(i, values));
      const target = pixels[i] * 4;

      data[target] = COLOR_RAMP[color];
      data[target + 1] = COLOR_RAMP[color + 1];
      data[target + 2] = COLOR_RAMP[color + 2];
      data[target + 3] = (COLOR_RAMP[color + 3] * fades[i]) / 255;
    }

    this.context.putImageData(this.image, 0, 0);
  }

  /** Blends the forecast points around the i-th visible pixel. */
  private severityAt(i: number, values: Float32Array): number {
    const { points, shares } = this.weights;
    const start = i * NEIGHBORS;
    let severity = 0;

    for (let j = start; j < start + NEIGHBORS; j++) {
      severity += values[points[j]] * shares[j];
    }

    return severity;
  }
}
