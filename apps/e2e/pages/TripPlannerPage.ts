import { expect, type Locator, type Page, type Route } from "@playwright/test";

import type { Plan, TripRequest } from "../../web/src/features/plan-trip/model/types";
import { offlineMapStyle } from "../fixtures/mapStyle";
import places from "../fixtures/places.json" with { type: "json" };
import { NOW, stormTrip } from "../fixtures/plans";

type Field = "Origin" | "Destination";

/** The trip planner as a driver sees it, with the API and the map tiles played back from recordings. */
export class TripPlannerPage {
  readonly planRequests: TripRequest[] = [];
  readonly searches: string[] = [];
  readonly pageErrors: string[] = [];

  readonly compareButton: Locator;
  readonly load: Locator;
  readonly routeCards: Locator;
  readonly mapLabels: Locator;
  readonly checkpoints: Locator;
  readonly popup: Locator;
  readonly truck: Locator;
  readonly forecast: Locator;
  readonly slider: Locator;

  constructor(readonly page: Page) {
    this.compareButton = page.getByRole("button", { name: /Compare routes|Checking routes/ });
    this.load = page.getByRole("textbox", { name: "Load weight" });
    this.routeCards = page.getByRole("button").filter({ has: page.getByRole("heading", { name: /^Route [ABC]$/ }) });
    this.mapLabels = page.locator(".route-label");
    this.checkpoints = page
      .getByRole("table")
      .getByRole("row")
      .filter({ has: page.getByRole("cell") });
    this.popup = page.locator(".maplibregl-popup");
    this.truck = page.locator(".truck-marker");
    this.forecast = page.getByRole("group", { name: "Weather forecast" });
    this.slider = page.getByRole("slider", { name: "Forecast hour" });

    page.on("pageerror", (error) => this.pageErrors.push(error.message));
  }

  async open(): Promise<void> {
    await this.page.clock.setFixedTime(NOW);
    await this.blockOutsideNetwork();
    await this.answerSearches();
    await this.answerPlans(stormTrip);
    await this.page.goto("/");
    await expect(this.page.getByRole("button", { name: "Zoom in" })).toBeVisible();
  }

  /** Opens the app and plans the recorded storm trip, or another one. */
  async openWithTrip(plan: Plan = stormTrip): Promise<void> {
    await this.open();
    await this.answerPlans(plan);
    await this.compare();
  }

  async compare(): Promise<void> {
    await this.compareButton.click();
    await expect(this.checkpoints.first()).toBeVisible();
    await expect(this.forecast).toBeVisible();
  }

  field(name: Field): Locator {
    return this.page.getByRole("combobox", { name });
  }

  async choosePlace(name: Field, query: string, label: string): Promise<void> {
    await this.field(name).fill(query);
    await this.page.getByRole("option", { name: label, exact: true }).click();
  }

  routeCard(id: string): Locator {
    return this.page.getByRole("button").filter({ has: this.page.getByRole("heading", { name: `Route ${id}` }) });
  }

  mapLabel(id: string): Locator {
    return this.mapLabels.filter({ hasText: `Route ${id}` });
  }

  layerButton(name: "Risk" | "Wind" | "Rain" | "Snow"): Locator {
    return this.forecast.getByRole("button", { name });
  }

  /** The map without its labels and controls, so only routes and heatmap can differ. */
  mapPicture(): Promise<Buffer> {
    return this.page.getByRole("region", { name: "Route map" }).screenshot({
      style: ".maplibregl-marker, .maplibregl-control-container, [role='group'] { visibility: hidden !important; }",
    });
  }

  async answerPlans(plan: Plan): Promise<void> {
    await this.onPlan((route) => route.fulfill({ json: plan }));
  }

  /** Decides how the next plan requests are answered. The latest call wins. */
  async onPlan(answer: (route: Route) => Promise<void>): Promise<void> {
    await this.page.unroute("**/api/plan");
    await this.page.route("**/api/plan", async (route) => {
      this.planRequests.push(route.request().postDataJSON());
      await answer(route);
    });
  }

  async onSearch(answer: (route: Route) => Promise<void>): Promise<void> {
    await this.page.unroute("**/api/geocode**");
    await this.page.route("**/api/geocode**", async (route) => {
      this.searches.push(new URL(route.request().url()).searchParams.get("q")!);
      await answer(route);
    });
  }

  private async answerSearches(): Promise<void> {
    await this.onSearch((route) => route.fulfill({ json: places }));
  }

  private async blockOutsideNetwork(): Promise<void> {
    await this.page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    await this.page.route("https://tiles.openfreemap.org/styles/**", (route) =>
      route.fulfill({ json: offlineMapStyle }),
    );
    await this.page.route("https://tiles.openfreemap.org/fonts/**", (route) => route.fulfill({ body: "" }));
  }
}
