import { requestJson } from "@/shared/api";

import type { Plan, TripRequest } from "../model/types";

export const planTrip = (trip: TripRequest): Promise<Plan> =>
  requestJson("/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(trip),
  });
