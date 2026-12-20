import { expect, test } from "@playwright/test";

/** Runs against the hosted app with the real routing and weather services: `npm run test:live`. */
test.describe("Live site", { tag: "@live" }, () => {
  test("S01 plans a real trip from search to heatmap", async ({ page }) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto("/");
    await page.getByRole("combobox", { name: "Destination" }).fill("Omaha");
    await page.getByRole("option", { name: "Omaha, Nebraska", exact: true }).click();
    await page.getByRole("button", { name: "Compare routes" }).click();

    await expect(page.getByText("Chicago, Illinois to Omaha, Nebraska")).toBeVisible({ timeout: 120_000 });
    await expect(page.getByRole("heading", { name: /^Route [ABC]$/ })).toHaveCount(3);
    await expect(page.locator(".route-label")).toHaveCount(3);
    await page.getByRole("slider", { name: "Forecast hour" }).press("End");
    await expect(page.getByText("48 h after departure")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("S02 the API refuses a trip in the past", async ({ request }) => {
    const response = await request.post("/api/plan", {
      data: {
        origin: { lat: 41.9, lon: -87.6 },
        destination: { lat: 39.7, lon: -105 },
        departure: "2020-01-01T00:00:00Z",
        load_lb: 42_000,
      },
    });

    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ departure: ["Departure is in the past."] });
  });
});
