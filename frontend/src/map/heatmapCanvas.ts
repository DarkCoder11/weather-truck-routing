import type { Heatmap, HeatLayer, LonLat } from "../api";
import { RISK, RISK_LEVELS } from "../risk";

const MAX_SIZE_PX = 420; // the GPU smooths the upscaling, so more pixels add nothing
const MILES_PER_DEGREE = 69;
const NEIGHBORS = 6; // forecast points blended into each pixel

/**
 * Draws the corridor forecast onto a small canvas that the map stretches over the area.
 *
 * Which forecast points feed each pixel never changes during a trip, so that is worked
 * out once. A new hour or layer then only blends numbers, which takes a millisecond or two.
 */
export class HeatmapCanvas {
  readonly canvas = document.createElement("canvas");
  /** Top-left, top-right, bottom-right, bottom-left, as MapLibre expects. */
  readonly corners: [LonLat, LonLat, LonLat, LonLat];
  private readonly context: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly weights: PixelWeights;

  constructor(
    private readonly heatmap: Heatmap,
    routes: LonLat[][],
  ) {
    const box = corridorBox(routes, heatmap.radius_mi);
    this.corners = [
      [box.west, box.north],
      [box.east, box.north],
      [box.east, box.south],
      [box.west, box.south],
    ];

    // Work in Web Mercator like the map, so the stretched canvas lines up with it.
    const top = mercatorY(box.north);
    const width = toRadians(box.east - box.west);
    const height = top - mercatorY(box.south);
    const scale = MAX_SIZE_PX / Math.max(width, height);
    this.canvas.width = Math.round(width * scale);
    this.canvas.height = Math.round(height * scale);
    this.context = this.canvas.getContext("2d", { willReadFrequently: true })!;

    const project = (lon: number, lat: number): [number, number] => [
      toRadians(lon - box.west) * scale,
      (top - mercatorY(lat)) * scale,
    ];
    const pixelsPerMile =
      (toRadians(1) * scale) / (MILES_PER_DEGREE * Math.cos(toRadians((box.north + box.south) / 2)));
    const fade = this.drawCorridorFade(routes, project, heatmap.radius_mi * pixelsPerMile);
    this.weights = pointWeights(
      heatmap.points.map(([lat, lon]) => project(lon, lat)),
      fade,
      this.canvas.width,
    );
    this.image = this.context.createImageData(this.canvas.width, this.canvas.height);
  }

  draw(layer: HeatLayer, hour: number): void {
    const values = valuesAt(this.heatmap.layers[layer], hour);
    const { pixels, fades, points, shares } = this.weights;
    const { data } = this.image;
    for (let i = 0; i < pixels.length; i++) {
      let severity = 0;
      for (let j = i * NEIGHBORS; j < (i + 1) * NEIGHBORS; j++) severity += values[points[j]] * shares[j];
      const color = Math.min(RAMP_STEPS - 1, Math.round((severity / 4) * (RAMP_STEPS - 1))) * 4;
      const offset = pixels[i] * 4;
      data[offset] = RAMP[color];
      data[offset + 1] = RAMP[color + 1];
      data[offset + 2] = RAMP[color + 2];
      data[offset + 3] = (RAMP[color + 3] * fades[i]) / 255;
    }
    this.context.putImageData(this.image, 0, 0);
  }

  /** Strokes the routes from wide and dark to narrow and bright: brightness is the opacity. */
  private drawCorridorFade(
    routes: LonLat[][],
    project: (lon: number, lat: number) => [number, number],
    radiusPx: number,
  ) {
    const { context, canvas } = this;
    const steps = 24;
    context.fillStyle = "#000";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.lineJoin = context.lineCap = "round";
    const lines = routes.map((route) => {
      const line = new Path2D();
      route.forEach(([lon, lat]) => line.lineTo(...project(lon, lat)));
      return line;
    });
    for (let step = 1; step <= steps; step++) {
      const brightness = Math.round((step / steps) * 255);
      context.strokeStyle = `rgb(${brightness}, 0, 0)`;
      context.lineWidth = 2 * radiusPx * (1 - (0.6 * (step - 1)) / steps);
      lines.forEach((line) => context.stroke(line));
    }
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    return Uint8Array.from({ length: canvas.width * canvas.height }, (_, pixel) => data[pixel * 4]);
  }
}

interface PixelWeights {
  pixels: Uint32Array; // index of each visible pixel
  fades: Uint8Array; // its opacity, 0 to 255
  points: Uint16Array; // the NEIGHBORS forecast points that feed it
  shares: Float32Array; // how much each of them counts, adding up to 1
}

/**
 * Inverse-distance weights from the closest forecast points to every visible pixel.
 * A point's share falls to zero just as a closer one replaces it, so there are no seams.
 */
export function pointWeights(positions: [number, number][], fade: Uint8Array, width: number): PixelWeights {
  const pixels = Uint32Array.from(fade.keys()).filter((pixel) => fade[pixel] > 0);
  const points = new Uint16Array(pixels.length * NEIGHBORS);
  const shares = new Float32Array(pixels.length * NEIGHBORS);
  const nearest = new Uint16Array(NEIGHBORS + 1);
  const distances = new Float64Array(NEIGHBORS + 1);

  pixels.forEach((pixel, i) => {
    const x = (pixel % width) + 0.5;
    const y = Math.floor(pixel / width) + 0.5;
    distances.fill(Infinity);
    for (let point = 0; point < positions.length; point++) {
      const distance = (positions[point][0] - x) ** 2 + (positions[point][1] - y) ** 2;
      if (distance >= distances[NEIGHBORS]) continue;
      let slot = NEIGHBORS;
      for (; slot > 0 && distances[slot - 1] > distance; slot--) {
        distances[slot] = distances[slot - 1];
        nearest[slot] = nearest[slot - 1];
      }
      distances[slot] = distance;
      nearest[slot] = point;
    }
    const reach = Math.sqrt(distances[NEIGHBORS]);
    let total = 0;
    for (let slot = 0; slot < NEIGHBORS; slot++) {
      if (distances[slot] === Infinity) continue;
      const distance = Math.max(Math.sqrt(distances[slot]), 0.5);
      const share =
        reach === Infinity ? 1 / distance ** 2 : (Math.max(reach - distance, 1e-6) / (reach * distance)) ** 2;
      points[i * NEIGHBORS + slot] = nearest[slot];
      shares[i * NEIGHBORS + slot] = share;
      total += share;
    }
    for (let slot = 0; slot < NEIGHBORS; slot++) shares[i * NEIGHBORS + slot] /= total;
  });
  return { pixels, fades: Uint8Array.from(pixels, (pixel) => fade[pixel]), points, shares };
}

function corridorBox(routes: LonLat[][], radiusMi: number) {
  const box = { west: Infinity, south: Infinity, east: -Infinity, north: -Infinity };
  for (const [lon, lat] of routes.flat()) {
    box.west = Math.min(box.west, lon);
    box.east = Math.max(box.east, lon);
    box.south = Math.min(box.south, lat);
    box.north = Math.max(box.north, lat);
  }
  const margin = (radiusMi / MILES_PER_DEGREE) * 1.1;
  const widest = margin / Math.cos(toRadians(box.north + margin));
  return { west: box.west - widest, east: box.east + widest, south: box.south - margin, north: box.north + margin };
}

/** Severity at every forecast point for a time between two forecast hours. */
export function valuesAt(hourly: number[][], hour: number): Float32Array {
  const before = Math.floor(hour);
  const share = hour - before;
  return Float32Array.from(hourly, (values) => {
    const after = values[before + 1] ?? values[before];
    return values[before] * (1 - share) + after * share;
  });
}

const RAMP_STEPS = 256;
const RAMP = buildRamp();

/** RGBA for severity 0 to 4. Calm weather is almost clear, danger is nearly solid. */
function buildRamp(): Uint8Array {
  const opacity = [0.2, 0.62, 0.74, 0.82, 0.88];
  const stops = RISK_LEVELS.map((level, index) => {
    const hex = parseInt(RISK[level].color.slice(1), 16);
    return [hex >> 16, (hex >> 8) & 255, hex & 255, opacity[index] * 255];
  });
  const ramp = new Uint8Array(RAMP_STEPS * 4);
  for (let step = 0; step < RAMP_STEPS; step++) {
    const position = (step / (RAMP_STEPS - 1)) * (stops.length - 1);
    const low = Math.min(Math.floor(position), stops.length - 2);
    for (let channel = 0; channel < 4; channel++) {
      ramp[step * 4 + channel] =
        stops[low][channel] + (stops[low + 1][channel] - stops[low][channel]) * (position - low);
    }
  }
  return ramp;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const mercatorY = (lat: number) => Math.asinh(Math.tan(toRadians(lat)));
