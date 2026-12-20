export type RiskLevel = "LOW" | "MODERATE" | "HIGH" | "SEVERE" | "NO_TRAVEL";
export type HeatLayer = "risk" | "wind" | "rain" | "snow";
export type Interval = 10 | 25 | 50;
export type LonLat = [number, number];

export interface Place {
  label: string;
  lat: number;
  lon: number;
}

export interface Checkpoint {
  mile: number;
  lat: number;
  lon: number;
  eta: string;
  covers_mi: number;
  path: LonLat[];
  weather: { wind_mph: number; gust_mph: number; rain_in_hr: number; snow_in_hr: number };
  risk: RiskLevel;
  causes: Exclude<HeatLayer, "risk">[];
}

export interface Route {
  id: string;
  summary: {
    distance_mi: number;
    duration_s: number;
    arrival: string;
    miles_by_risk: Record<RiskLevel, number>;
    average_risk: number;
    max_risk: RiskLevel;
  };
  checkpoints: Checkpoint[];
}

export interface Heatmap {
  radius_mi: number;
  hours: number;
  points: [lat: number, lon: number][];
  /** Where each risk level starts for this load, or null if it never occurs. */
  legend: Record<Exclude<HeatLayer, "risk">, (number | null)[]>;
  layers: Record<HeatLayer, number[][]>;
}

export interface Plan {
  departure: string;
  routes: Route[];
  recommendation: { route_id: string | null; ranking: string[]; reason: string };
  heatmap: Heatmap;
}

export interface TripRequest {
  origin: Place;
  destination: Place;
  departure: string;
  load_lb: number;
  interval_mi: Interval;
}

export const searchPlaces = (query: string, signal: AbortSignal) =>
  call<Place[]>(`/api/geocode?q=${encodeURIComponent(query)}`, { signal });

export const planTrip = (trip: TripRequest) =>
  call<Plan>("/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(trip),
  });

async function call<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(errorMessage(body));
  return body as T;
}

/** Errors are `{detail}` from the server or `{field: [messages]}` from validation. */
function errorMessage(body: unknown): string {
  if (body && typeof body === "object") {
    const first = Object.values(body).flat()[0];
    if (typeof first === "string") return first;
  }
  return "Something went wrong while planning the trip. Please try again.";
}
