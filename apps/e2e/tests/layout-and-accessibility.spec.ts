import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { closedTrip } from "../fixtures/plans";
import { expect, test } from "../fixtures/test";

const accessibilityProblems = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();

  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target).join(" | ")}`);
};

test.describe("Layout", () => {
  for (const width of [320, 375, 768, 899, 900, 1280, 1920]) {
    test(`L01 nothing is cut off at ${width} px`, async ({ page, planner }) => {
      await page.setViewportSize({ width, height: 800 });
      await planner.openWithTrip();

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const dock = (await planner.forecast.boundingBox())!;
      const map = (await page.getByRole("region", { name: "Route map" }).boundingBox())!;

      expect(overflow).toBeLessThanOrEqual(0);
      expect(dock.x).toBeGreaterThanOrEqual(map.x);
      expect(dock.x + dock.width).toBeLessThanOrEqual(map.x + map.width);
    });
  }

  test("L02 phones show the form, then the map, then the results", async ({ page, planner }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await planner.openWithTrip();

    const top = async (locator: ReturnType<typeof page.locator>) => (await locator.boundingBox())!.y;
    const form = await top(planner.compareButton);
    const map = await top(page.getByRole("region", { name: "Route map" }));
    const results = await top(planner.routeCard("B"));

    expect(form).toBeLessThan(map);
    expect(map).toBeLessThan(results);
  });
});

test.describe("Accessibility", () => {
  test("A01 the empty form has no WCAG 2.2 AA problems", async ({ page, planner }) => {
    await planner.open();

    expect(await accessibilityProblems(page)).toEqual([]);
  });

  test("A02 the results and the forecast have no WCAG 2.2 AA problems", async ({ page, planner }) => {
    await planner.openWithTrip();

    expect(await accessibilityProblems(page)).toEqual([]);
  });

  test("A03 errors and the No Travel warning have no WCAG 2.2 AA problems", async ({ page, planner }) => {
    await planner.openWithTrip(closedTrip);
    await planner.load.fill("");
    await planner.field("Origin").fill("");
    await planner.compareButton.click();
    await expect(page.getByText("Choose a place from the list")).toBeVisible();

    expect(await accessibilityProblems(page)).toEqual([]);
  });

  test("A04 a whole trip can be planned with the keyboard", async ({ page, planner, isMobile }) => {
    test.skip(isMobile, "Keyboard flow is checked on desktop");
    await planner.open();

    await planner.field("Destination").focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("San Francisco");
    await expect(page.getByRole("option").first()).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(planner.field("Destination")).toHaveValue("San Francisco, California");

    await page.keyboard.press("Enter");
    await expect(planner.checkpoints.first()).toBeVisible();

    await planner.routeCard("C").focus();
    await page.keyboard.press("Enter");
    await expect(planner.routeCard("C")).toHaveAttribute("aria-pressed", "true");
  });

  test("A05 screen readers hear that results are loading and then ready", async ({ page, planner }) => {
    await planner.open();
    const results = page.locator("[aria-live='polite'][aria-busy]");
    const { promise: held, resolve: release } = Promise.withResolvers<void>();

    await planner.onPlan(async (route) => {
      await held;
      await route.fulfill({ status: 502, json: { detail: "Please try again." } });
    });
    await planner.compareButton.click();
    await expect(results).toHaveAttribute("aria-busy", "true");

    release();
    await expect(results).toHaveAttribute("aria-busy", "false");
  });
});
