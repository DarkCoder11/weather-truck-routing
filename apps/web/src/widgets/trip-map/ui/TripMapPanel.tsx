import "maplibre-gl/dist/maplibre-gl.css";
import "./tripMap.css";

import Box from "@mui/material/Box";
import { type Ref, useCallback, useEffect, useImperativeHandle, useState } from "react";

import type { PlannedTrip } from "@/features/plan-trip";

import { TripMap } from "../lib/TripMap";
import { ForecastDock } from "./ForecastDock";

interface TripMapPanelProps {
  ref: Ref<TripMap | null>;
  trip: PlannedTrip | null;
  selectedRouteId: string;
  onSelect: (routeId: string) => void;
}

/** Owns the map instance. React passes it changes, the map draws them itself. */
export function TripMapPanel({ ref, trip, selectedRouteId, onSelect }: TripMapPanelProps) {
  const [map, setMap] = useState<TripMap | null>(null);

  const createMap = useCallback(
    (container: HTMLDivElement) => {
      const instance = new TripMap(container, onSelect);
      setMap(instance);

      return () => instance.destroy();
    },
    [onSelect],
  );

  useImperativeHandle<TripMap | null, TripMap | null>(ref, () => map, [map]);

  useEffect(() => {
    if (trip) {
      map?.setPlan(trip.plan);
    }
  }, [map, trip]);

  useEffect(() => {
    map?.selectRoute(selectedRouteId);
  }, [map, trip, selectedRouteId]);

  return (
    <>
      <Box ref={createMap} sx={{ height: "100%" }} role="region" aria-label="Route map" />

      {map && trip && <ForecastDock key={trip.plan.departure} map={map} trip={trip} />}
    </>
  );
}
