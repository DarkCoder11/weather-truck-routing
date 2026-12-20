import { expect, test } from "vitest";

import type { Route } from "../api";
import { pointWeights, valuesAt } from "./heatmapCanvas";
import { truckPosition } from "./truckPosition";

test("the heatmap blends between forecast hours and stops at the last one", () => {
  const hourly = [[0, 2, 4]];
  expect(valuesAt(hourly, 0.5)[0]).toBe(1);
  expect(valuesAt(hourly, 2)[0]).toBe(4);
});

test("a pixel takes almost all of its color from a forecast point right on it", () => {
  const around: [number, number][] = [
    [0.5, 0.5],
    [9, 0],
    [0, 9],
    [9, 9],
    [12, 0],
    [0, 12],
    [12, 12],
    [20, 20],
  ];
  const { points, shares } = pointWeights(around, Uint8Array.of(255), 1);
  expect(shares.reduce((sum, share) => sum + share)).toBeCloseTo(1);
  expect(points[0]).toBe(0);
  expect(shares[0]).toBeGreaterThan(0.95);
});

test("the truck follows checkpoint arrival times along the line", () => {
  const stop = (mile: number, minute: number, path: [number, number][]) => ({
    mile,
    eta: new Date(minute * 60_000).toISOString(),
    path,
  });
  const route = {
    checkpoints: [
      stop(0, 0, [
        [0, 0],
        [1, 0],
      ]),
      stop(100, 60, [
        [1, 0],
        [2, 0],
      ]),
    ],
  } as unknown as Route;
  const position = truckPosition(route);
  expect(position(30 * 60_000)).toEqual([1, 0]);
  expect(position(999 * 60_000)).toEqual([2, 0]);
});
