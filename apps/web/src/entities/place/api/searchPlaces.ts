import { requestJson } from "@/shared/api";

import type { Place } from "../model/types";

export const searchPlaces = (query: string, signal: AbortSignal): Promise<Place[]> =>
  requestJson(`/api/geocode?q=${encodeURIComponent(query)}`, { signal });
