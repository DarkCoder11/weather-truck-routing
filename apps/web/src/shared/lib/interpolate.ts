/** Value at x from sorted points, held flat beyond both ends. */
export function interpolate(x: number, xs: number[], ys: number[]): number {
  if (x <= xs[0]) {
    return ys[0];
  }

  if (x >= xs[xs.length - 1]) {
    return ys[ys.length - 1];
  }

  let low = 0;
  let high = xs.length - 1;

  while (high - low > 1) {
    const middle = (low + high) >> 1;

    if (xs[middle] <= x) {
      low = middle;
    } else {
      high = middle;
    }
  }

  const share = (x - xs[low]) / (xs[high] - xs[low]);

  return ys[low] + (ys[high] - ys[low]) * share;
}
