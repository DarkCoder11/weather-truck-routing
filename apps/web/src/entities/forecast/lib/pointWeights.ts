/** Forecast points blended into each pixel. */
export const NEIGHBORS = 6;

const MIN_DISTANCE_PX = 0.5;

export interface PixelWeights {
  /** Index of each visible pixel, and its opacity from 0 to 255. */
  pixels: Uint32Array;
  fades: Uint8Array;
  /** The NEIGHBORS forecast points that feed each pixel, and their shares, adding up to 1. */
  points: Uint16Array;
  shares: Float32Array;
}

/**
 * Inverse-distance weights from the closest forecast points to every visible pixel.
 * A point's share falls to zero just as a closer one replaces it, so there are no seams.
 */
export function pointWeights(positions: [number, number][], fade: Uint8Array, width: number): PixelWeights {
  const pixels = Uint32Array.from(fade.keys()).filter((pixel) => fade[pixel] > 0);
  const points = new Uint16Array(pixels.length * NEIGHBORS);
  const shares = new Float32Array(pixels.length * NEIGHBORS);
  const nearest = new NearestPoints();

  pixels.forEach((pixel, i) => {
    const x = (pixel % width) + 0.5;
    const y = Math.floor(pixel / width) + 0.5;

    nearest.find(positions, x, y);
    nearest.writeShares(points, shares, i * NEIGHBORS);
  });

  return { pixels, fades: Uint8Array.from(pixels, (pixel) => fade[pixel]), points, shares };
}

/** The closest points to one pixel. Reused for every pixel, because there are tens of thousands. */
class NearestPoints {
  /** One more than needed: the distance of the last one is where a share reaches zero. */
  private readonly points = new Uint16Array(NEIGHBORS + 1);
  private readonly squaredDistances = new Float64Array(NEIGHBORS + 1);

  find(positions: [number, number][], x: number, y: number): void {
    this.squaredDistances.fill(Infinity);

    for (let point = 0; point < positions.length; point++) {
      const squaredDistance = (positions[point][0] - x) ** 2 + (positions[point][1] - y) ** 2;

      if (squaredDistance < this.squaredDistances[NEIGHBORS]) {
        this.insert(point, squaredDistance);
      }
    }
  }

  writeShares(points: Uint16Array, shares: Float32Array, offset: number): void {
    const reach = Math.sqrt(this.squaredDistances[NEIGHBORS]);
    let total = 0;

    for (let slot = 0; slot < NEIGHBORS; slot++) {
      if (this.squaredDistances[slot] === Infinity) {
        break;
      }

      const distance = Math.max(Math.sqrt(this.squaredDistances[slot]), MIN_DISTANCE_PX);
      const share = shareAt(distance, reach);

      points[offset + slot] = this.points[slot];
      shares[offset + slot] = share;
      total += share;
    }

    for (let slot = 0; slot < NEIGHBORS; slot++) {
      shares[offset + slot] /= total;
    }
  }

  /** Insertion sort: moves farther points back one slot to keep the list in order. */
  private insert(point: number, squaredDistance: number): void {
    let slot = NEIGHBORS;

    while (slot > 0 && this.squaredDistances[slot - 1] > squaredDistance) {
      this.squaredDistances[slot] = this.squaredDistances[slot - 1];
      this.points[slot] = this.points[slot - 1];
      slot--;
    }

    this.squaredDistances[slot] = squaredDistance;
    this.points[slot] = point;
  }
}

/** Modified Shepard weighting. Without a limit (few points) it is plain inverse distance. */
function shareAt(distance: number, reach: number): number {
  if (reach === Infinity) {
    return 1 / distance ** 2;
  }

  return (Math.max(reach - distance, 1e-6) / (reach * distance)) ** 2;
}
