import "maplibre-gl/dist/maplibre-gl.css";
import "../map/map.css";

import Box from "@mui/material/Box";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";

import type { PlannedTrip } from "../App";
import { TripMap } from "../map/tripMap";
import { ForecastDock } from "./ForecastDock";

interface Props {
  ref: Ref<TripMap | null>;
  trip: PlannedTrip | null;
  selectedId: string;
  onSelect: (routeId: string) => void;
}

/** Owns the map instance. React passes it changes, the map draws them itself. */
export default function MapPanel({ ref, trip, selectedId, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<TripMap | null>(null);
  useImperativeHandle<TripMap | null, TripMap | null>(ref, () => map, [map]);

  useEffect(() => {
    const instance = new TripMap(container.current!, onSelect);
    setMap(instance);
    return () => instance.destroy();
  }, [onSelect]);

  useEffect(() => {
    if (trip) map?.setPlan(trip.plan);
  }, [map, trip]);

  useEffect(() => {
    map?.selectRoute(selectedId);
  }, [map, trip, selectedId]);

  return (
    <>
      <Box ref={container} sx={{ height: "100%" }} role="region" aria-label="Route map" />
      {map && trip && <ForecastDock key={trip.plan.departure} map={map} trip={trip} />}
    </>
  );
}
