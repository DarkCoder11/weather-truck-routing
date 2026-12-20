import { type Map as MapLibreMap, Marker } from "maplibre-gl";

import { RISK } from "@/entities/risk";
import type { Route } from "@/entities/route";
import { formatDuration, type LonLat } from "@/shared/lib";

/** A clickable label on every route with its name, time and worst risk. */
export class RouteLabels {
  private labels = new Map<string, Marker>();

  constructor(
    private readonly map: MapLibreMap,
    private readonly onSelect: (routeId: string) => void,
  ) {}

  replace(routes: Route[]): void {
    this.labels.forEach((label) => label.remove());
    this.labels = new Map(routes.map((route) => [route.id, this.addLabel(route, routes)]));
  }

  highlight(routeId: string): void {
    this.labels.forEach((label, id) => {
      const isHighlighted = id === routeId;
      const element = label.getElement();

      element.setAttribute("aria-pressed", String(isHighlighted));
      element.style.zIndex = isHighlighted ? "2" : "1";
    });
  }

  private addLabel(route: Route, routes: Route[]): Marker {
    const element = labelElement(route);

    element.addEventListener("click", (event) => {
      event.stopPropagation();
      this.onSelect(route.id);
    });

    return new Marker({ element, anchor: "bottom", offset: [0, -10] })
      .setLngLat(clearestSpot(route, routes))
      .addTo(this.map);
  }
}

function labelElement({ id, summary }: Route): HTMLButtonElement {
  const { label, color } = RISK[summary.max_risk];
  const element = document.createElement("button");

  element.type = "button";
  element.className = "route-label";
  element.style.setProperty("--risk", color);
  element.textContent = `Route ${id}`;

  // Hidden by the stylesheet on small screens.
  const details = document.createElement("span");
  details.textContent = `, ${formatDuration(summary.duration_s)}, ${label}`;
  element.append(details);

  return element;
}

/** The checkpoint farthest from the other routes, where a label is easiest to tell apart. */
function clearestSpot(route: Route, routes: Route[]): LonLat {
  const others = routes.filter(({ id }) => id !== route.id).flatMap(({ checkpoints }) => checkpoints);

  let best = route.checkpoints[Math.floor(route.checkpoints.length / 2)];
  let bestDistance = 0;

  for (const checkpoint of route.checkpoints) {
    const distances = others.map(({ lat, lon }) => Math.hypot(lat - checkpoint.lat, lon - checkpoint.lon));
    const nearest = Math.min(...distances);

    // With a single route there are no others, and the nearest one is infinitely far away.
    if (Number.isFinite(nearest) && nearest > bestDistance) {
      best = checkpoint;
      bestDistance = nearest;
    }
  }

  return [best.lon, best.lat];
}
