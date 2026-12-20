import { useState } from "react";

import { planTrip } from "../api/planTrip";
import type { PlannedTrip, TripRequest } from "./types";

/** The planned trip, the route being looked at, and the state of the request behind them. */
export function useTripPlanner() {
  const [trip, setTrip] = useState<PlannedTrip | null>(null);
  const [selectedRouteId, selectRoute] = useState("A");
  const [isPlanning, setIsPlanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(request: TripRequest) {
    setIsPlanning(true);
    setError(null);

    try {
      const plan = await planTrip(request);

      setTrip({ request, plan });
      selectRoute(plan.recommendation.ranking[0]);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setIsPlanning(false);
    }
  }

  return { trip, selectedRouteId, selectRoute, isPlanning, error, submit };
}
