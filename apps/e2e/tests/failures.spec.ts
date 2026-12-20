import { stormTrip } from "../fixtures/plans";
import { expect, test } from "../fixtures/test";

test.describe("When something goes wrong", () => {
  test.beforeEach(({ planner }) => planner.open());

  const cases = [
    {
      id: "E01",
      name: "no truck route exists",
      status: 422,
      body: JSON.stringify({ detail: "No truck route was found between these places. Try a nearby city." }),
      message: "No truck route was found between these places. Try a nearby city.",
    },
    {
      id: "E02",
      name: "a field is refused by the server",
      status: 400,
      body: JSON.stringify({ destination: ["Choose a destination away from the origin."] }),
      message: "Choose a destination away from the origin.",
    },
    {
      id: "E03",
      name: "the weather limit is reached",
      status: 502,
      body: JSON.stringify({ detail: "The weather service has reached its usage limit. Try again later." }),
      message: "The weather service has reached its usage limit. Try again later.",
    },
    {
      id: "E04",
      name: "the host answers with an HTML error page",
      status: 504,
      body: "<h1>Gateway timeout</h1>",
      message: "Something went wrong while planning the trip. Please try again.",
    },
  ];

  for (const { id, name, status, body, message } of cases) {
    test(`${id} explains it when ${name}`, async ({ page, planner }) => {
      await planner.onPlan((route) => route.fulfill({ status, body }));
      await planner.compareButton.click();

      await expect(page.getByRole("alert")).toHaveText(message);
      await expect(planner.compareButton).toBeEnabled();
    });
  }

  test("E05 explains it when the driver is offline", async ({ page, planner }) => {
    await planner.onPlan((route) => route.abort());
    await planner.compareButton.click();

    await expect(page.getByRole("alert")).toHaveText("Could not reach the server. Check your connection.");
  });

  test("E06 a retry works and the error goes away", async ({ page, planner }) => {
    await planner.onPlan((route) => route.fulfill({ status: 502, json: { detail: "Please try again." } }));
    await planner.compareButton.click();
    await expect(page.getByText("Please try again.")).toBeVisible();

    await planner.answerPlans(stormTrip);
    await planner.compare();

    await expect(page.getByText("Please try again.")).toHaveCount(0);
  });

  test("E07 a failed second trip keeps the first one on screen", async ({ page, planner }) => {
    await planner.compare();
    await planner.onPlan((route) => route.fulfill({ status: 502, json: { detail: "Please try again." } }));
    await planner.compareButton.click();

    await expect(page.getByText("Please try again.")).toBeVisible();
    await expect(planner.routeCards).toHaveCount(3);
    await expect(planner.mapLabels).toHaveCount(3);
  });

  test("E08 the results still work when the map cannot load", async ({ page, planner }) => {
    await page.route("https://tiles.openfreemap.org/**", (route) => route.abort());
    await page.reload();
    await planner.compare();

    await expect(planner.routeCards).toHaveCount(3);
    await planner.slider.press("End");
    await expect(planner.forecast).toContainText("48 h after departure");
  });
});
