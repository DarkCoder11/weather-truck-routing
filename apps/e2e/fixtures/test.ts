import { test as base } from "@playwright/test";

import { TripPlannerPage } from "../pages/TripPlannerPage";

export { expect } from "@playwright/test";

/** Every test gets a planner, and fails if the page threw an error along the way. */
export const test = base.extend<{ planner: TripPlannerPage }>({
  planner: async ({ page }, provide) => {
    const planner = new TripPlannerPage(page);

    await provide(planner);

    base.expect(planner.pageErrors, "errors thrown by the page").toEqual([]);
  },
});
