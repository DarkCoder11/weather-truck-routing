import { expect, test } from "vitest";

import { pointWeights } from "./pointWeights";
import { valuesAt } from "./valuesAt";

test("the heatmap blends between forecast hours and stops at the last one", () => {
  const hourly = [[0, 2, 4]];

  expect(valuesAt(hourly, 0.5)[0]).toBe(1);
  expect(valuesAt(hourly, 2)[0]).toBe(4);
});

test("a pixel takes almost all of its color from a forecast point right on it", () => {
  const onThePixel: [number, number] = [0.5, 0.5];
  const around: [number, number][] = [
    [9, 0],
    [0, 9],
    [9, 9],
    [12, 0],
    [0, 12],
    [12, 12],
    [20, 20],
  ];

  const { points, shares } = pointWeights([onThePixel, ...around], Uint8Array.of(255), 1);

  expect(shares.reduce((sum, share) => sum + share)).toBeCloseTo(1);
  expect(points[0]).toBe(0);
  expect(shares[0]).toBeGreaterThan(0.95);
});
