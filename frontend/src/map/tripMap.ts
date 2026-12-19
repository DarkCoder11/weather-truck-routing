import {
  type CanvasSource,
  type ExpressionSpecification,
  type GeoJSONSource,
  LngLatBounds,
  Map as MapLibreMap,
  type MapLayerMouseEvent,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

import type { Feature } from "geojson";

import type { HeatLayer, Plan, Route } from "../api";
import { describeWeather } from "../components/CheckpointTable";
import { duration, localTime } from "../format";
import { RISK, RISK_LEVELS } from "../risk";
import { HeatmapCanvas } from "./heatmapCanvas";
import { routeLine, truckPosition } from "./truckPosition";

setWorkerUrl(workerUrl);

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const CONTINENTAL_US: [number, number, number, number] = [-124, 25, -67, 49];
const INK = "#063d4b";

const riskColor = [
  "match",
  ["get", "risk"],
  ...RISK_LEVELS.flatMap((level) => [level, RISK[level].color]),
  "#888",
] as unknown as ExpressionSpecification;

/** Everything drawn on the map. Plain MapLibre, so moving the slider never re-renders React. */
export class TripMap {
  private readonly map: MapLibreMap;
  private readonly ready: Promise<unknown>;
  private readonly popup = new Popup({ closeButton: false, offset: 12, maxWidth: "260px" });
  private plan: Plan | null = null;
  private heat: HeatmapCanvas | null = null;
  private labels = new Map<string, Marker>();
  private truck: { marker: Marker; positionAt: (time: number) => [number, number] } | null = null;
  private view: { layer: HeatLayer; hour: number } = { layer: "risk", hour: 0 };
  private destroyed = false;

  constructor(
    container: HTMLElement,
    private readonly onSelect: (routeId: string) => void,
  ) {
    this.map = new MapLibreMap({
      container,
      style: STYLE_URL,
      bounds: CONTINENTAL_US,
      fitBoundsOptions: { padding: 24 },
      attributionControl: { compact: true, customAttribution: "Weather by Open-Meteo, routing by Valhalla" },
      dragRotate: false,
      // On phones the map is part of a scrolling page, so one finger has to scroll past it.
      cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
      pitchWithRotate: false,
    });
    this.map.touchZoomRotate.disableRotation();
    this.map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    this.ready = new Promise((resolve) => this.map.once("load", resolve)).then(
      () => !this.destroyed && this.addLayers(),
    );
  }

  destroy(): void {
    this.destroyed = true;
    this.map.remove();
  }

  async setPlan(plan: Plan): Promise<void> {
    this.plan = plan;
    this.popup.remove();
    this.labels.forEach((label) => label.remove());
    this.labels = new Map(plan.routes.map((route) => [route.id, this.addRouteLabel(route, plan)]));
    const bounds = new LngLatBounds();
    plan.routes.forEach((route) => routeLine(route).forEach((point) => bounds.extend(point)));
    this.map.fitBounds(bounds, { padding: this.padding(), duration: 600 });

    await this.ready;
    if (this.destroyed || this.plan !== plan) return;
    this.setData("segments", plan.routes.flatMap(segmentFeatures));
    this.setData("checkpoints", plan.routes.flatMap(checkpointFeatures));
    this.replaceHeatmap(plan);
  }

  async selectRoute(routeId: string): Promise<void> {
    const route = this.plan?.routes.find(({ id }) => id === routeId);
    if (!route) return;
    this.labels.forEach((label, id) => {
      label.getElement().setAttribute("aria-pressed", String(id === routeId));
      label.getElement().style.zIndex = id === routeId ? "2" : "1";
    });
    this.truck?.marker.remove();
    const positionAt = truckPosition(route);
    this.truck = {
      positionAt,
      marker: new Marker({ element: truckElement() }).setLngLat(positionAt(this.time)).addTo(this.map),
    };

    await this.ready;
    if (this.destroyed) return;
    const when = (selected: unknown, other: unknown) =>
      ["case", ["==", ["get", "route"], routeId], selected, other] as unknown as ExpressionSpecification;
    this.map.setPaintProperty("route-casing", "line-width", when(10, 5));
    this.map.setPaintProperty("route-casing", "line-color", when(INK, "#ffffff"));
    this.map.setPaintProperty("route-line", "line-width", when(6, 3.5));
    this.map.setPaintProperty("checkpoints", "circle-radius", [
      "interpolate",
      ["linear"],
      ["zoom"],
      3.5,
      when(2.5, 1.5),
      6.5,
      when(5, 3),
    ]);
    this.map.setPaintProperty("checkpoints", "circle-stroke-width", when(2, 1));
    for (const layer of ["route-casing", "route-line"]) this.map.setLayoutProperty(layer, "line-sort-key", when(1, 0));
    this.map.setLayoutProperty("checkpoints", "circle-sort-key", when(1, 0));
    this.map.setFilter("checkpoint-etas", ["==", ["get", "route"], routeId]);
  }

  setHeatmap(layer: HeatLayer, hour: number): void {
    this.view = { layer, hour };
    this.truck?.marker.setLngLat(this.truck.positionAt(this.time));
    this.drawHeatmap();
  }

  /** Opens the popup for a checkpoint, or closes it when index is null. */
  showCheckpoint(routeId: string, index: number | null, move: boolean): void {
    const checkpoint = index === null ? null : this.plan?.routes.find(({ id }) => id === routeId)?.checkpoints[index];
    if (!checkpoint) {
      this.popup.remove();
      return;
    }
    const content = document.createElement("div");
    const lines = [
      `Route ${routeId}, mile ${Math.round(checkpoint.mile)}`,
      `Arrives ${localTime(checkpoint.eta, checkpoint)}`,
      describeWeather(checkpoint.weather),
      `Gusts to ${checkpoint.weather.gust_mph} mph`,
      `${RISK[checkpoint.risk].label} risk${checkpoint.causes.length ? ` from ${checkpoint.causes.join(" and ")}` : ""}`,
    ];
    for (const line of lines) content.appendChild(document.createElement("div")).textContent = line;
    this.popup.setLngLat([checkpoint.lon, checkpoint.lat]).setDOMContent(content).addTo(this.map);
    if (move) this.map.easeTo({ center: [checkpoint.lon, checkpoint.lat], zoom: Math.max(this.map.getZoom(), 8) });
  }

  private get time(): number {
    return Date.parse(this.plan!.departure) + this.view.hour * 3_600_000;
  }

  /** Room for the forecast dock at the bottom and the route labels. */
  private padding() {
    const { clientHeight, clientWidth } = this.map.getContainer();
    const side = Math.min(70, clientWidth * 0.1);
    return { top: 60, left: side, right: side, bottom: Math.min(230, clientHeight * 0.42) };
  }

  private setData(source: string, features: Feature[]): void {
    this.map.getSource<GeoJSONSource>(source)!.setData({ type: "FeatureCollection", features });
  }

  private addLayers(): void {
    const { map } = this;
    for (const source of ["segments", "checkpoints"]) {
      map.addSource(source, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    }
    const line = { type: "line", source: "segments", layout: { "line-cap": "round", "line-join": "round" } } as const;
    map.addLayer({ ...line, id: "route-casing", paint: { "line-color": "#ffffff", "line-width": 5 } });
    map.addLayer({ ...line, id: "route-line", paint: { "line-color": riskColor, "line-width": 3.5 } });
    map.addLayer({
      id: "checkpoints",
      type: "circle",
      source: "checkpoints",
      paint: {
        "circle-color": "#ffffff",
        "circle-stroke-color": riskColor,
        "circle-radius": 3,
        "circle-stroke-width": 1,
      },
    });
    map.addLayer({
      id: "checkpoint-etas",
      type: "symbol",
      source: "checkpoints",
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

    const open = (event: MapLayerMouseEvent) => {
      const { route, index } = event.features![0].properties;
      map.getCanvas().style.cursor = "pointer";
      this.showCheckpoint(route, index, false);
    };
    map.on("mousemove", "checkpoints", open);
    map.on("click", "checkpoints", open);
    map.on("mouseleave", "checkpoints", () => {
      map.getCanvas().style.cursor = "";
      this.popup.remove();
    });
    map.on("click", "route-line", (event) => this.onSelect(event.features![0].properties.route));
  }

  private replaceHeatmap(plan: Plan): void {
    const { map } = this;
    if (map.getLayer("heatmap")) map.removeLayer("heatmap");
    if (map.getSource("heatmap")) map.removeSource("heatmap");
    this.heat = new HeatmapCanvas(plan.heatmap, plan.routes.map(routeLine));
    this.heat.draw(this.view.layer, this.view.hour);
    map.addSource("heatmap", {
      type: "canvas",
      canvas: this.heat.canvas,
      coordinates: this.heat.corners,
      animate: false,
    });
    map.addLayer(
      {
        id: "heatmap",
        type: "raster",
        source: "heatmap",
        paint: { "raster-fade-duration": 0, "raster-resampling": "linear" },
      },
      map.getStyle().layers.find(({ type }) => type === "symbol")?.id, // keep place names readable
    );
  }

  private drawHeatmap(): void {
    const source = this.map.getSource<CanvasSource>("heatmap");
    if (!this.heat || !source) return;
    this.heat.draw(this.view.layer, this.view.hour);
    // Playing for one step uploads the canvas once instead of on every map frame.
    source.play();
    source.pause();
    this.map.triggerRepaint();
  }

  private addRouteLabel(route: Route, plan: Plan): Marker {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "route-label";
    element.textContent = `Route ${route.id}`;
    const details = element.appendChild(document.createElement("span")); // hidden on small screens
    details.textContent = `, ${duration(route.summary.duration_s)}, ${RISK[route.summary.max_risk].label}`;
    element.style.setProperty("--risk", RISK[route.summary.max_risk].color);
    element.addEventListener("click", (event) => {
      event.stopPropagation();
      this.onSelect(route.id);
    });
    return new Marker({ element, anchor: "bottom", offset: [0, -10] })
      .setLngLat(clearestSpot(route, plan.routes))
      .addTo(this.map);
  }
}

/** The checkpoint farthest from the other routes, where a label is easiest to tell apart. */
function clearestSpot(route: Route, routes: Route[]): [number, number] {
  const others = routes.filter(({ id }) => id !== route.id).flatMap(({ checkpoints }) => checkpoints);
  let best = route.checkpoints[Math.floor(route.checkpoints.length / 2)];
  let bestDistance = 0;
  for (const checkpoint of route.checkpoints) {
    const distance = Math.min(...others.map(({ lat, lon }) => Math.hypot(lat - checkpoint.lat, lon - checkpoint.lon)));
    if (Number.isFinite(distance) && distance > bestDistance) [best, bestDistance] = [checkpoint, distance];
  }
  return [best.lon, best.lat];
}

const segmentFeatures = (route: Route): Feature[] =>
  route.checkpoints.map(({ path, risk }) => ({
    type: "Feature",
    geometry: { type: "LineString", coordinates: path },
    properties: { route: route.id, risk },
  }));

const checkpointFeatures = (route: Route): Feature[] =>
  route.checkpoints.map((checkpoint, index) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [checkpoint.lon, checkpoint.lat] },
    properties: { route: route.id, index, risk: checkpoint.risk, eta: localTime(checkpoint.eta, checkpoint, false) },
  }));

function truckElement(): HTMLElement {
  const element = document.createElement("div");
  element.className = "truck-marker";
  element.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M2 6h12v10H2zM15 9h4l3 4v3h-7z"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/></svg>';
  return element;
}
