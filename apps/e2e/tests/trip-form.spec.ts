import type { Page } from "@playwright/test";

import { expect, test } from "../fixtures/test";

const SAN_FRANCISCO = "San Francisco, California";

const departurePart = (page: Page, name: string) =>
  page.getByRole("group", { name: "Departure" }).getByRole("spinbutton", { name });

test.describe("Trip form", () => {
  test.beforeEach(({ planner }) => planner.open());

  test("F01 starts with an example trip that can be planned at once", async ({ planner }) => {
    await expect(planner.field("Origin")).toHaveValue("Chicago, Illinois");
    await expect(planner.field("Destination")).toHaveValue("Denver, Colorado");
    await expect(planner.load).toHaveValue("42000");

    await planner.compare();

    expect(planner.planRequests).toHaveLength(1);
  });

  test("F02 sends exactly what the driver entered", async ({ page, planner }) => {
    await planner.choosePlace("Destination", "San Francisco", SAN_FRANCISCO);
    await planner.load.fill("31500");
    await page.getByRole("button", { name: "10 mi" }).click();
    await planner.compare();

    expect(planner.planRequests[0]).toMatchObject({
      origin: { label: "Chicago, Illinois" },
      destination: { label: SAN_FRANCISCO, lat: expect.any(Number), lon: expect.any(Number) },
      load_lb: 31_500,
      interval_mi: 10,
    });
  });

  test("F03 departure is the next full hour in the origin's time zone, not the browser's", async ({ planner }) => {
    await planner.compare();

    // It is 12:10 PM in Chicago, so the example leaves at 1:00 PM CST.
    expect(planner.planRequests[0].departure).toBe("2026-12-20T19:00:00.000Z");
  });

  test("F04 keeps the departure hour when the origin moves to another time zone", async ({ planner }) => {
    await planner.choosePlace("Origin", "San Francisco", SAN_FRANCISCO);
    await planner.compare();

    // Still 1:00 PM, now Pacific time.
    expect(planner.planRequests[0].departure).toBe("2026-12-20T21:00:00.000Z");
  });

  test("F05 searches once after a pause, not on every key", async ({ page, planner }) => {
    await planner.field("Destination").click();
    await planner.field("Destination").press("ControlOrMeta+a");
    await page.keyboard.type("San Francisco");
    await expect(page.getByRole("option").first()).toBeVisible();

    expect(planner.searches).toEqual(["San Francisco"]);
  });

  test("F06 says when no place matches", async ({ page, planner }) => {
    await planner.onSearch((route) => route.fulfill({ json: [] }));
    await planner.field("Origin").fill("Atlantis");

    await expect(page.getByText("No places found in the US, Canada or Mexico")).toBeVisible();
  });

  test("F07 says when the place search is down", async ({ page, planner }) => {
    await planner.onSearch((route) => route.fulfill({ status: 502, json: { detail: "down" } }));
    await planner.field("Origin").fill("Dallas");

    await expect(page.getByText("Search is not available right now")).toBeVisible();
  });

  test("F08 survives clearing the origin and asks for a place", async ({ page, planner }) => {
    await planner.field("Origin").fill("");
    await planner.compareButton.click();

    await expect(page.getByText("Choose a place from the list")).toHaveCount(1);
    expect(planner.planRequests).toHaveLength(0);
  });

  test("F09 asks for both places when both are missing", async ({ page, planner }) => {
    await planner.field("Origin").fill("");
    await planner.field("Destination").fill("");
    await planner.compareButton.click();

    await expect(page.getByText("Choose a place from the list")).toHaveCount(2);
  });

  for (const { id, load, isValid } of [
    { id: "F10", load: "", isValid: false },
    { id: "F11", load: "80001", isValid: false },
    { id: "F12", load: "0", isValid: true },
    { id: "F13", load: "80000", isValid: true },
  ]) {
    test(`${id} load "${load}" is ${isValid ? "accepted" : "refused"}`, async ({ page, planner }) => {
      await planner.load.fill(load);
      await expect(page.getByText("0 to 80,000 lb")).toHaveCount(isValid ? 0 : 1);

      await planner.compareButton.click();

      await expect.poll(() => planner.planRequests.length).toBe(isValid ? 1 : 0);
    });
  }

  test("F14 the load only takes digits", async ({ planner }) => {
    await planner.load.fill("-4a2,0.00");

    await expect(planner.load).toHaveValue("42000");
  });

  test("F15 refuses a departure in the past", async ({ page, planner, isMobile }) => {
    test.skip(isMobile, "Phones pick the date in a dialog that does not offer past days");
    await departurePart(page, "Day").click();
    await page.keyboard.type("18");

    await expect(page.getByText("Departure is in the past")).toBeVisible();
    await planner.compareButton.click();
    expect(planner.planRequests).toHaveLength(0);
  });

  test("F16 refuses a departure beyond the forecast", async ({ page, planner, isMobile }) => {
    test.skip(isMobile, "Phones pick the date in a dialog that does not offer those days");
    await departurePart(page, "Day").click();
    await page.keyboard.type("30");

    await expect(page.getByText("Choose a day within 8 days")).toBeVisible();
    await planner.compareButton.click();
    expect(planner.planRequests).toHaveLength(0);
  });

  test("F17 one checkpoint interval is always selected", async ({ page }) => {
    const twentyFive = page.getByRole("button", { name: "25 mi" });

    await twentyFive.click();

    await expect(twentyFive).toHaveAttribute("aria-pressed", "true");
  });

  test("F18 a second press while planning does not send the trip twice", async ({ page, planner }) => {
    const { promise: held, resolve: release } = Promise.withResolvers<void>();
    const { stormTrip } = await import("../fixtures/plans");

    await planner.onPlan(async (route) => {
      await held;
      await route.fulfill({ json: stormTrip });
    });

    await planner.compareButton.click();
    await expect(planner.compareButton).toBeDisabled();
    await expect(planner.compareButton).toHaveText(/Checking routes and forecasts/);
    await page.keyboard.press("Enter");
    release();

    await expect(planner.checkpoints.first()).toBeVisible();
    expect(planner.planRequests).toHaveLength(1);
  });
});
