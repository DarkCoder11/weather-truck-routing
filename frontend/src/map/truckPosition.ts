import type { LonLat, Route } from "../api";

/** Returns a function giving the truck's place on the route at a time, for the map marker. */
export function truckPosition(route: Route): (time: number) => LonLat {
  const line = routeLine(route);
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + distance(line[i - 1], line[i]));
  const total = route.checkpoints.at(-1)!.mile;
  const lineMiles = lengths.map((length) => (length / lengths.at(-1)!) * total);

  const etas = route.checkpoints.map((checkpoint) => Date.parse(checkpoint.eta));
  const miles = route.checkpoints.map((checkpoint) => checkpoint.mile);
  return (time) => {
    const mile = interpolate(time, etas, miles);
    return [
      interpolate(
        mile,
        lineMiles,
        line.map(([lon]) => lon),
      ),
      interpolate(
        mile,
        lineMiles,
        line.map(([, lat]) => lat),
      ),
    ];
  };
}

/** The whole route. Each checkpoint's stretch starts where the previous one ended. */
export function routeLine(route: Route): LonLat[] {
  return route.checkpoints.flatMap(({ path }, index) => (index === 0 ? path : path.slice(1)));
}

/** Value at x from sorted points, held flat beyond both ends. */
export function interpolate(x: number, xs: number[], ys: number[]): number {
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  let low = 0;
  let high = xs.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (xs[middle] <= x) low = middle;
    else high = middle;
  }
  return ys[low] + ((ys[high] - ys[low]) * (x - xs[low])) / (xs[high] - xs[low]);
}

/** Good enough between neighbouring points of a line: degrees, corrected for latitude. */
function distance([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  return Math.hypot((lon2 - lon1) * Math.cos((lat1 * Math.PI) / 180), lat2 - lat1);
}
