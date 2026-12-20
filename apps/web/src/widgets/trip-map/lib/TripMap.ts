import {
  LngLatBounds,
  type LngLatBoundsLike,
  Map as MapLibreMap,
  type MapLayerMouseEvent,
  Marker,
  NavigationControl,
  type PaddingOptions,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

import { type Route, routeLine, truckPosition } from "@/entities/route";
import type { Plan } from "@/features/plan-trip";
import type { LonLat } from "@/shared/lib";

import { checkpointPopup } from "./checkpointPopup";
import { HeatmapOverlay, type HeatmapView } from "./HeatmapOverlay";
import { RouteLabels } from "./RouteLabels";
import { addTripLayers, CHECKPOINT_LAYER, highlightRoute, ROUTE_LINE_LAYER, setTripRoutes } from "./tripLayers";
import { truckElement } from "./truckElement";

setWorkerUrl(workerUrl);

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const CONTINENTAL_US: LngLatBoundsLike = [-124, 25, -67, 49];
const CHECKPOINT_ZOOM = 8;
const MS_PER_HOUR = 3_600_000;

/** Everything drawn on the map. Plain MapLibre, so moving the slider never re-renders React. */
export class TripMap {
  private readonly map: MapLibreMap;
  private readonly heatmap: HeatmapOverlay;
  private readonly labels: RouteLabels;
  private readonly truck = new Marker({ element: truckElement() });
  private readonly popup = new Popup({ closeButton: false, offset: 12, maxWidth: "260px" });

  /** Resolves once the base map is drawn and our layers can be used. */
  private readonly ready: Promise<void>;
  private isDestroyed = false;

  private plan: Plan | null = null;
  private view: HeatmapView = { layer: "risk", hour: 0 };
  private truckPositionAt: ((time: number) => LonLat) | null = null;

  constructor(
    container: HTMLElement,
    private readonly onSelect: (routeId: string) => void,
  ) {
    this.map = createMap(container);
    this.heatmap = new HeatmapOverlay(this.map);
    this.labels = new RouteLabels(this.map, onSelect);
    this.ready = this.setUpLayers();
  }

  destroy(): void {
    this.isDestroyed = true;
    this.map.remove();
  }

  async setPlan(plan: Plan): Promise<void> {
    const { routes, heatmap } = plan;

    this.plan = plan;
    this.popup.remove();
    this.labels.replace(routes);
    this.fitRoutes(routes);

    await this.ready;

    const isOutdated = this.isDestroyed || this.plan !== plan;

    if (isOutdated) {
      return;
    }

    setTripRoutes(this.map, routes);
    this.heatmap.replace(heatmap, routes.map(routeLine), this.view);
  }

  async selectRoute(routeId: string): Promise<void> {
    const route = this.findRoute(routeId);

    if (!route) {
      return;
    }

    this.labels.highlight(routeId);
    this.truckPositionAt = truckPosition(route);
    this.moveTruck();
    this.truck.addTo(this.map);

    await this.ready;

    if (!this.isDestroyed) {
      highlightRoute(this.map, routeId);
    }
  }

  setHeatmap(view: HeatmapView): void {
    this.view = view;
    this.moveTruck();
    this.heatmap.draw(view);
  }

  /** Opens the popup for a checkpoint, or closes it when the index is null. */
  showCheckpoint(routeId: string, index: number | null, { moveMap = false } = {}): void {
    const checkpoint = index === null ? undefined : this.findRoute(routeId)?.checkpoints[index];

    if (!checkpoint) {
      this.popup.remove();

      return;
    }

    const position: LonLat = [checkpoint.lon, checkpoint.lat];
    this.popup.setLngLat(position).setDOMContent(checkpointPopup(routeId, checkpoint)).addTo(this.map);

    if (moveMap) {
      this.map.easeTo({ center: position, zoom: Math.max(this.map.getZoom(), CHECKPOINT_ZOOM) });
    }
  }

  private async setUpLayers(): Promise<void> {
    await this.map.once("load");

    if (this.isDestroyed) {
      return;
    }

    addTripLayers(this.map);
    this.listenToPointer();
  }

  private listenToPointer(): void {
    const openCheckpoint = (event: MapLayerMouseEvent) => {
      const { route, index } = event.features![0].properties;

      this.map.getCanvas().style.cursor = "pointer";
      this.showCheckpoint(route, index);
    };

    this.map.on("mousemove", CHECKPOINT_LAYER, openCheckpoint);
    this.map.on("click", CHECKPOINT_LAYER, openCheckpoint);

    this.map.on("mouseleave", CHECKPOINT_LAYER, () => {
      this.map.getCanvas().style.cursor = "";
      this.popup.remove();
    });

    this.map.on("click", ROUTE_LINE_LAYER, (event) => {
      this.onSelect(event.features![0].properties.route);
    });
  }

  private findRoute(routeId: string): Route | undefined {
    return this.plan?.routes.find(({ id }) => id === routeId);
  }

  private moveTruck(): void {
    if (!this.plan || !this.truckPositionAt) {
      return;
    }

    const time = Date.parse(this.plan.departure) + this.view.hour * MS_PER_HOUR;
    this.truck.setLngLat(this.truckPositionAt(time));
  }

  private fitRoutes(routes: Route[]): void {
    const bounds = new LngLatBounds();
    routes.flatMap(routeLine).forEach((point) => bounds.extend(point));

    this.map.fitBounds(bounds, { padding: roomForControls(this.map.getContainer()), duration: 600 });
  }
}

function createMap(container: HTMLElement): MapLibreMap {
  const map = new MapLibreMap({
    container,
    style: STYLE_URL,
    bounds: CONTINENTAL_US,
    fitBoundsOptions: { padding: 24 },
    attributionControl: { compact: true, customAttribution: "Weather by Open-Meteo, routing by Valhalla" },
    dragRotate: false,
    pitchWithRotate: false,
    // On phones the map is part of a scrolling page, so one finger has to scroll past it.
    cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
  });

  map.touchZoomRotate.disableRotation();
  map.addControl(new NavigationControl({ showCompass: false }), "top-right");

  return map;
}

/** Keeps the routes clear of the forecast dock at the bottom and the labels at the top. */
function roomForControls({ clientWidth, clientHeight }: HTMLElement): PaddingOptions {
  const side = Math.min(70, clientWidth * 0.1);

  return { top: 60, left: side, right: side, bottom: Math.min(230, clientHeight * 0.42) };
}
