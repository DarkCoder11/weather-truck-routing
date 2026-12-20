import { closedTrip, stormTrip, twoRouteTrip } from "../fixtures/plans";
import { expect, test } from "../fixtures/test";

test.describe("Results", () => {
  test("R01 recommends the safest route and explains the cost in time", async ({ page, planner }) => {
    await planner.openWithTrip();

    await expect(page.getByText(/Route B has fewer Severe miles than Route A, 0 against 25/)).toBeVisible();
    await expect(page.getByText(/1 h 52 min longer than Route A, the fastest option/)).toBeVisible();
    await expect(planner.routeCard("B")).toContainText("Recommended");
    await expect(page.getByText("Recommended", { exact: true })).toHaveCount(1);
  });

  test("R02 lists three routes from best to worst, the best one selected", async ({ planner }) => {
    await planner.openWithTrip();

    await expect(planner.routeCards.getByRole("heading")).toHaveText(["Route B", "Route A", "Route C"]);
    await expect(planner.routeCard("B")).toHaveAttribute("aria-pressed", "true");
    await expect(planner.routeCard("A")).toHaveAttribute("aria-pressed", "false");
  });

  test("R03 a card shows the time, distance, arrival and every ranking measure", async ({ planner }) => {
    await planner.openWithTrip();

    const card = planner.routeCard("B");
    await expect(card).toContainText("13 h 27 min");
    await expect(card).toContainText("775 mi, arrives Mon 8:46 AM MST");
    await expect(card.getByRole("definition")).toHaveText(["0 mi", "25 mi", "0.1 / 4"]);
  });

  test("R04 shows times where the truck is, not where the browser is", async ({ page, planner }) => {
    await planner.openWithTrip();

    // The example origin stays Chicago, while the recorded checkpoints run from California to Utah.
    await expect(page.getByText("42,000 lb, departs Sun 8:20 PM CST")).toBeVisible();
    await expect(planner.checkpoints.first()).toContainText("Sun 6:20 PM");
    await expect(planner.checkpoints.last()).toContainText("Mon 8:46 AM");
  });

  test("R05 the table has every checkpoint with its weather and risk", async ({ planner }) => {
    await planner.openWithTrip();

    const routeB = stormTrip.routes.find(({ id }) => id === "B")!;
    await expect(planner.checkpoints).toHaveCount(routeB.checkpoints.length);
    await expect(planner.checkpoints.nth(6).getByRole("cell")).toHaveText([
      "150",
      "Sun 8:56 PM",
      "9.5",
      "0",
      "1.87",
      "High",
    ]);
  });

  test("R06 choosing a card changes the table and the map label", async ({ page, planner }) => {
    await planner.openWithTrip();
    await planner.routeCard("C").click();

    await expect(page.getByRole("heading", { name: "Route C checkpoints" })).toBeVisible();
    await expect(planner.checkpoints).toHaveCount(33);
    await expect(planner.mapLabel("C")).toHaveAttribute("aria-pressed", "true");
    await expect(planner.mapLabel("B")).toHaveAttribute("aria-pressed", "false");
  });

  test("R07 choosing a map label changes the card", async ({ planner }) => {
    await planner.openWithTrip();
    await planner.mapLabel("A").click();

    await expect(planner.routeCard("A")).toHaveAttribute("aria-pressed", "true");
    await expect(planner.routeCard("B")).toHaveAttribute("aria-pressed", "false");
  });

  test("R08 a checkpoint opens on the map with its arrival, weather and cause", async ({ page, planner }) => {
    await planner.openWithTrip();
    await page.getByRole("button", { name: "Show mile 150 on the map" }).click();

    await expect(planner.popup).toContainText("Route B, mile 150");
    await expect(planner.popup).toContainText("Arrives Sun 8:56 PM PST");
    await expect(planner.popup).toContainText("snow 1.87 in/hr");
    await expect(planner.popup).toContainText("High risk from snow");
  });

  test("R09 hovering the risk strip points at the map until the mouse leaves", async ({ page, planner, isMobile }) => {
    test.skip(isMobile, "Phones have no hover");
    await planner.openWithTrip();
    await planner.routeCard("B").locator("[aria-hidden] > span").nth(6).hover();
    await expect(planner.popup).toContainText("Route B, mile 150");

    await page.getByRole("heading", { level: 1 }).hover();

    await expect(planner.popup).toHaveCount(0);
  });

  test("R10 recommends nothing when every route is No Travel", async ({ page, planner }) => {
    await planner.openWithTrip(closedTrip);

    await expect(page.getByText(/Every route crosses No Travel weather/)).toBeVisible();
    await expect(page.getByText("Recommended", { exact: true })).toHaveCount(0);
    await expect(planner.routeCard("A")).toContainText("No Travel40 mi");
  });

  test("R11 says so when a trip has fewer than three different routes", async ({ page, planner }) => {
    await planner.openWithTrip(twoRouteTrip);

    await expect(page.getByText("Only 2 clearly different truck routes exist for this trip.")).toBeVisible();
    await expect(planner.routeCards).toHaveCount(2);
  });

  test("R12 a new trip replaces the old one completely", async ({ page, planner }) => {
    await planner.openWithTrip();
    await planner.routeCard("C").click();
    await planner.answerPlans(twoRouteTrip);
    await planner.compareButton.click();

    await expect(planner.mapLabels).toHaveCount(2);
    await expect(planner.truck).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Route B checkpoints" })).toBeVisible();
  });
});
