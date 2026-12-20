import { stormTrip } from "../fixtures/plans";
import { expect, test } from "../fixtures/test";

test.describe("Map and forecast", () => {
  test.beforeEach(({ planner }) => planner.openWithTrip());

  test("M01 shows every route with a label, and one truck", async ({ planner, isMobile }) => {
    await expect(planner.mapLabels).toHaveCount(3);
    await expect(planner.truck).toBeVisible();

    if (!isMobile) {
      await expect(planner.mapLabel("A")).toHaveText("Route A, 11 h 35 min, Severe");
    }
  });

  test("M02 the slider covers 0 to 48 hours from departure", async ({ planner }) => {
    await expect(planner.slider).toHaveAttribute("min", "0");
    await expect(planner.slider).toHaveAttribute("max", "48");
    await expect(planner.forecast).toContainText("Sun 8:20 PM CST");

    await planner.slider.press("End");

    await expect(planner.forecast).toContainText("Tue 8:20 PM CST");
    await expect(planner.forecast).toContainText("48 h after departure");
  });

  test("M03 arrow keys move the slider by a quarter of an hour", async ({ planner }) => {
    for (let press = 0; press < 4; press++) {
      await planner.slider.press("ArrowRight");
    }

    await expect(planner.forecast).toContainText("Sun 9:20 PM CST");
    await expect(planner.slider).toHaveAttribute("aria-valuetext", "1 hours after departure, Sun 9:20 PM CST");
  });

  test("M04 the heatmap changes with the hour and with the layer", async ({ planner }) => {
    const settled = async () => {
      let previous = await planner.mapPicture();
      await expect
        .poll(async () => {
          const current = await planner.mapPicture();
          const isSettled = current.equals(previous);
          previous = current;

          return isSettled;
        })
        .toBe(true);

      return previous;
    };

    const atDeparture = await settled();
    await planner.slider.press("End");
    const atTheEnd = await settled();
    await planner.layerButton("Snow").click();
    const snowAtTheEnd = await settled();

    expect(atTheEnd.equals(atDeparture)).toBe(false);
    expect(snowAtTheEnd.equals(atTheEnd)).toBe(false);
  });

  test("M05 the truck moves along its route with the slider", async ({ planner }) => {
    const start = (await planner.truck.boundingBox())!;

    await planner.slider.press("End");

    // Salt Lake City is east of San Francisco.
    await expect.poll(async () => (await planner.truck.boundingBox())!.x).toBeGreaterThan(start.x + 50);
  });

  test("M06 the wind legend follows the load rules", async ({ planner }) => {
    await planner.layerButton("Wind").click();

    await expect(planner.forecast).toContainText("ModerateFrom 25 mph");
    await expect(planner.forecast).toContainText("HighNot at this load");
    await expect(planner.forecast).toContainText("SevereFrom 35 mph");
    await expect(planner.forecast).toContainText("No TravelFrom 45 mph");
  });

  test("M07 rain and snow have their own thresholds", async ({ planner }) => {
    await planner.layerButton("Rain").click();
    await expect(planner.forecast).toContainText("HighFrom 0.25 in/hr");

    await planner.layerButton("Snow").click();
    await expect(planner.forecast).toContainText("HighFrom 1 in/hr");
  });

  test("M08 play moves the forecast and pause holds it", async ({ planner }) => {
    await planner.forecast.getByRole("button", { name: "Play forecast" }).click();
    await expect.poll(async () => Number(await planner.slider.inputValue())).toBeGreaterThan(1);
    await planner.forecast.getByRole("button", { name: "Pause forecast" }).click();

    const paused = await planner.slider.inputValue();
    await planner.layerButton("Wind").click();

    await expect(planner.slider).toHaveValue(paused);
  });

  test("M09 play stops by itself at 48 hours and starts again from 0", async ({ planner }) => {
    await planner.slider.press("End");
    await planner.slider.press("ArrowLeft");
    await planner.forecast.getByRole("button", { name: "Play forecast" }).click();

    await expect(planner.slider).toHaveValue("48");
    const play = planner.forecast.getByRole("button", { name: "Play forecast" });
    await expect(play).toBeVisible();

    await play.click();

    await expect.poll(async () => Number(await planner.slider.inputValue())).toBeLessThan(40);
  });

  test("M10 moving the slider stops the playback", async ({ planner }) => {
    await planner.forecast.getByRole("button", { name: "Play forecast" }).click();
    await expect.poll(async () => Number(await planner.slider.inputValue())).toBeGreaterThan(1);
    await planner.slider.press("Home");

    await expect(planner.forecast.getByRole("button", { name: "Play forecast" })).toBeVisible();
    await expect(planner.slider).toHaveValue("0");
  });

  test("M11 the forecast never asks the server for more data", async ({ page, planner }) => {
    const requests: string[] = [];
    page.on("request", (request) => request.url().includes("/api/") && requests.push(request.url()));

    await planner.slider.press("End");
    await planner.layerButton("Rain").click();
    await planner.slider.press("Home");
    await planner.routeCard("C").click();
    await expect(planner.checkpoints).toHaveCount(33);

    expect(requests).toEqual([]);
  });

  test("M12 the recording covers 49 hours for every heatmap point", () => {
    const { hours, layers, points } = stormTrip.heatmap;

    for (const layer of Object.values(layers)) {
      expect(layer).toHaveLength(points.length);
      expect(layer.every((values) => values.length === hours + 1)).toBe(true);
    }
  });
});
