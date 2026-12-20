import type { Hazard, RiskLevel } from "@/entities/risk/@x/route";
import type { LonLat, Position } from "@/shared/lib";

export interface Weather {
  wind_mph: number;
  gust_mph: number;
  rain_in_hr: number;
  snow_in_hr: number;
}

export interface Checkpoint extends Position {
  mile: number;
  eta: string;
  /** Miles of road this checkpoint speaks for, and the line they follow. */
  covers_mi: number;
  path: LonLat[];
  weather: Weather;
  risk: RiskLevel;
  causes: Hazard[];
}

export interface RouteSummary {
  distance_mi: number;
  duration_s: number;
  arrival: string;
  miles_by_risk: Record<RiskLevel, number>;
  average_risk: number;
  max_risk: RiskLevel;
}

export interface Route {
  id: string;
  summary: RouteSummary;
  checkpoints: Checkpoint[];
}

/** Points at a checkpoint on the map, or at nothing when the index is null. */
export type CheckpointHandler = (routeId: string, index: number | null, options?: { moveMap: boolean }) => void;
