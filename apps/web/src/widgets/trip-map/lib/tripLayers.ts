import type { Feature } from "geojson";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";

import { RISK, RISK_LEVELS } from "@/entities/risk";
import type { Route } from "@/entities/route";
import { INK } from "@/shared/config";
import { localTime } from "@/shared/lib";

const SEGMENTS = "segments";
const CHECKPOINTS = "checkpoints";

/** Layers that react to the pointer. */
export const ROUTE_LINE_LAYER = "route-line";
export const CHECKPOINT_LAYER = "checkpoints";

const ROUTE_CASING_LAYER = "route-casing";
const ARRIVAL_LAYER = "checkpoint-etas";

const riskColor = [
  "match",
  ["get", "risk"],
  ...RISK_LEVELS.flatMap((level) => [level, RISK[level].color]),
  "#888",
] as unknown as ExpressionSpecification;

/** Adds the empty route and checkpoint layers, from bottom to top. */
export function addTripLayers(map: MapLibreMap): void {
  for (const source of [SEGMENTS, CHECKPOINTS]) {
    map.addSource(source, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  }

  const line = {
    type: "line",
    source: SEGMENTS,
    layout: { "line-cap": "round", "line-join": "round" },
  } as const;

  map.addLayer({ ...line, id: ROUTE_CASING_LAYER, paint: { "line-color": "#ffffff", "line-width": 5 } });
  map.addLayer({ ...line, id: ROUTE_LINE_LAYER, paint: { "line-color": riskColor, "line-width": 3.5 } });

  map.addLayer({
    id: CHECKPOINT_LAYER,
    type: "circle",
    source: CHECKPOINTS,
    paint: {
      "circle-color": "#ffffff",
      "circle-stroke-color": riskColor,
      "circle-radius": 3,
      "circle-stroke-width": 1,
    },
  });

  map.addLayer({
    id: ARRIVAL_LAYER,
    type: "symbol",
    source: CHECKPOINTS,
    layout: {
      "text-field": ["get", "eta"],
      "text-font": ["Noto Sans Bold"],
      "text-size": 12,
      "text-variable-anchor": ["top", "bottom", "left", "right"],
      "text-radial-offset": 0.8,
      "text-padding": 10,
    },
    paint: { "text-color": INK, "text-halo-color": "#ffffff", "text-halo-width": 1.75 },
  });
}

export function setTripRoutes(map: MapLibreMap, routes: Route[]): void {
  setFeatures(map, SEGMENTS, routes.flatMap(segmentFeatures));
  setFeatures(map, CHECKPOINTS, routes.flatMap(checkpointFeatures));
}

/** Draws one route bolder and above the others, with its arrival times. */
export function highlightRoute(map: MapLibreMap, routeId: string): void {
  const isHighlighted: ExpressionSpecification = ["==", ["get", "route"], routeId];
  const when = (highlighted: number | string, other: number | string): ExpressionSpecification => [
    "case",
    isHighlighted,
    highlighted,
    other,
  ];

  map.setPaintProperty(ROUTE_CASING_LAYER, "line-width", when(10, 5));
  map.setPaintProperty(ROUTE_CASING_LAYER, "line-color", when(INK, "#ffffff"));
  map.setLayoutProperty(ROUTE_CASING_LAYER, "line-sort-key", when(1, 0));

  map.setPaintProperty(ROUTE_LINE_LAYER, "line-width", when(6, 3.5));
  map.setLayoutProperty(ROUTE_LINE_LAYER, "line-sort-key", when(1, 0));

  // Smaller when zoomed out, where checkpoints sit close together.
  const radiusByZoom: ExpressionSpecification = [
    "interpolate",
    ["linear"],
    ["zoom"],
    3.5,
    when(2.5, 1.5),
    6.5,
    when(5, 3),
  ];
  map.setPaintProperty(CHECKPOINT_LAYER, "circle-radius", radiusByZoom);
  map.setPaintProperty(CHECKPOINT_LAYER, "circle-stroke-width", when(2, 1));
  map.setLayoutProperty(CHECKPOINT_LAYER, "circle-sort-key", when(1, 0));

  map.setFilter(ARRIVAL_LAYER, isHighlighted);
}

function setFeatures(map: MapLibreMap, source: string, features: Feature[]): void {
  map.getSource<GeoJSONSource>(source)!.setData({ type: "FeatureCollection", features });
}

function segmentFeatures(route: Route): Feature[] {
  return route.checkpoints.map(({ path, risk }) => ({
    type: "Feature",
    geometry: { type: "LineString", coordinates: path },
    properties: { route: route.id, risk },
  }));
}

function checkpointFeatures(route: Route): Feature[] {
  return route.checkpoints.map((checkpoint, index) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [checkpoint.lon, checkpoint.lat] },
    properties: {
      route: route.id,
      index,
      risk: checkpoint.risk,
      eta: localTime(checkpoint.eta, checkpoint, { withZone: false }),
    },
  }));
}
