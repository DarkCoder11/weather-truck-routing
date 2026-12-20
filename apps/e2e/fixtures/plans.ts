import type { Plan } from "../../web/src/features/plan-trip/model/types";
import stormTripJson from "./storm-trip.json" with { type: "json" };

/**
 * A real answer of the API: San Francisco to Salt Lake City with 42,000 lb, through a Sierra storm.
 * Route A is the fastest but has Severe miles, so the slower Route B is recommended.
 */
export const stormTrip = stormTripJson as unknown as Plan;

/** Shortly before the recorded departure, so the recording never gets old. */
export const NOW = new Date("2026-12-20T18:10:00Z");

/** Every route crosses No Travel weather. */
export const closedTrip: Plan = {
  ...stormTrip,
  routes: stormTrip.routes.map((route) => ({
    ...route,
    summary: {
      ...route.summary,
      max_risk: "NO_TRAVEL",
      miles_by_risk: { ...route.summary.miles_by_risk, NO_TRAVEL: 40 },
    },
  })),
  recommendation: {
    route_id: null,
    ranking: ["A", "B", "C"],
    reason: "Every route crosses No Travel weather at this departure time. Delay the trip.",
  },
};

export const twoRouteTrip: Plan = {
  ...stormTrip,
  routes: stormTrip.routes.slice(0, 2),
  recommendation: { ...stormTrip.recommendation, ranking: ["B", "A"] },
};
