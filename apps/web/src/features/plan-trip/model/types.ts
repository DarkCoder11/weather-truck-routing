import type { Heatmap } from "@/entities/forecast";
import type { Place } from "@/entities/place";
import type { Route } from "@/entities/route";

export type Interval = 10 | 25 | 50;

export interface TripRequest {
  origin: Place;
  destination: Place;
  departure: string;
  load_lb: number;
  interval_mi: Interval;
}

export interface Recommendation {
  /** Null when every route crosses No Travel weather. */
  route_id: string | null;
  ranking: string[];
  reason: string;
}

export interface Plan {
  departure: string;
  routes: Route[];
  recommendation: Recommendation;
  heatmap: Heatmap;
}

export interface PlannedTrip {
  request: TripRequest;
  plan: Plan;
}
