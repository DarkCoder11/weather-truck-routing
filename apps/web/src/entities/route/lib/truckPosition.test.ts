import { expect, test } from "vitest";

import type { LonLat } from "@/shared/lib";

import type { Route } from "../model/types";
import { truckPosition } from "./truckPosition";

const MINUTE = 60_000;

test("the truck follows checkpoint arrival times along the line", () => {
  const checkpoint = (mile: number, minute: number, path: LonLat[]) => ({
    mile,
    eta: new Date(minute * MINUTE).toISOString(),
    path,
  });

  const start = checkpoint(0, 0, [
    [0, 0],
    [1, 0],
  ]);
  const finish = checkpoint(100, 60, [
    [1, 0],
    [2, 0],
  ]);
  const route = { checkpoints: [start, finish] } as unknown as Route;

  const positionAt = truckPosition(route);

  expect(positionAt(30 * MINUTE)).toEqual([1, 0]);
  expect(positionAt(999 * MINUTE)).toEqual([2, 0]);
});
