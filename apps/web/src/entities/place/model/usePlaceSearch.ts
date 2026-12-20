import { useEffect, useState } from "react";

import { searchPlaces } from "../api/searchPlaces";
import type { Place } from "./types";

const DEBOUNCE_MS = 250;

interface SearchResult {
  query: string;
  places: Place[];
  hasFailed: boolean;
}

const NO_RESULT: SearchResult = { query: "", places: [], hasFailed: false };

/** Searches as the driver types: waits for a pause, and cancels a search that is out of date. */
export function usePlaceSearch(query: string, enabled: boolean) {
  const [result, setResult] = useState(NO_RESULT);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const controller = new AbortController();

    async function search() {
      try {
        const places = await searchPlaces(query, controller.signal);

        setResult({ query, places, hasFailed: false });
      } catch {
        if (!controller.signal.aborted) {
          setResult({ query, places: [], hasFailed: true });
        }
      }
    }

    const timer = setTimeout(search, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, enabled]);

  const isCurrent = result.query === query;

  return {
    places: enabled ? result.places : NO_RESULT.places,
    isSearching: enabled && !isCurrent,
    hasFailed: enabled && isCurrent && result.hasFailed,
  };
}
