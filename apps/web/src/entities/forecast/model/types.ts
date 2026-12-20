import type { Hazard } from "@/entities/risk/@x/forecast";

export type HeatLayer = "risk" | Hazard;

export interface Heatmap {
  radius_mi: number;
  hours: number;
  points: [lat: number, lon: number][];
  /** Where each risk level starts for this load, or null if it never occurs. */
  legend: Record<Hazard, (number | null)[]>;
  /** Severity from 0 to 4, per layer, point and hour. */
  layers: Record<HeatLayer, number[][]>;
}
