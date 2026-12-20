export type LonLat = [lon: number, lat: number];

export interface Position {
  lat: number;
  lon: number;
}

export const MILES_PER_DEGREE = 69;

export const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Height on a Web Mercator map, in radians from the equator. */
export const mercatorY = (lat: number): number => Math.asinh(Math.tan(toRadians(lat)));
