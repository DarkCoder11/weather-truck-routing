import type { CanvasSource, Map as MapLibreMap } from "maplibre-gl";

import { type Heatmap, HeatmapCanvas, type HeatLayer } from "@/entities/forecast";
import type { LonLat } from "@/shared/lib";

const HEATMAP = "heatmap";

export interface HeatmapView {
  layer: HeatLayer;
  hour: number;
}

/** Shows the heatmap canvas on the map, under the place names. */
export class HeatmapOverlay {
  private heatmapCanvas: HeatmapCanvas | null = null;

  constructor(private readonly map: MapLibreMap) {}

  replace(heatmap: Heatmap, routes: LonLat[][], { layer, hour }: HeatmapView): void {
    this.remove();

    this.heatmapCanvas = new HeatmapCanvas(heatmap, routes);
    this.heatmapCanvas.draw(layer, hour);

    const { canvas, corners } = this.heatmapCanvas;
    const firstLabelLayer = this.map.getStyle().layers.find(({ type }) => type === "symbol");

    this.map.addSource(HEATMAP, { type: "canvas", canvas, coordinates: corners, animate: false });
    this.map.addLayer(
      {
        id: HEATMAP,
        type: "raster",
        source: HEATMAP,
        paint: { "raster-fade-duration": 0, "raster-resampling": "linear" },
      },
      firstLabelLayer?.id,
    );
  }

  draw({ layer, hour }: HeatmapView): void {
    const source = this.map.getSource<CanvasSource>(HEATMAP);

    if (!this.heatmapCanvas || !source) {
      return;
    }

    this.heatmapCanvas.draw(layer, hour);

    // Playing for one step uploads the canvas once instead of on every map frame.
    source.play();
    source.pause();
    this.map.triggerRepaint();
  }

  private remove(): void {
    if (this.map.getLayer(HEATMAP)) {
      this.map.removeLayer(HEATMAP);
    }

    if (this.map.getSource(HEATMAP)) {
      this.map.removeSource(HEATMAP);
    }
  }
}
