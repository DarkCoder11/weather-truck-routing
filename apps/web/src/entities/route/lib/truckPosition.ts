import { interpolate, type LonLat, toRadians } from "@/shared/lib";

import type { Route } from "../model/types";
import { routeLine } from "./routeLine";

/** Returns a function giving the truck's place on the route at a time (unix milliseconds). */
export function truckPosition(route: Route): (time: number) => LonLat {
  const line = routeLine(route);
  const lons = line.map(([lon]) => lon);
  const lats = line.map(([, lat]) => lat);
  const lineMiles = milesAlong(line, route.checkpoints.at(-1)!.mile);

  const checkpointTimes = route.checkpoints.map(({ eta }) => Date.parse(eta));
  const checkpointMiles = route.checkpoints.map(({ mile }) => mile);

  return (time) => {
    const mile = interpolate(time, checkpointTimes, checkpointMiles);

    return [interpolate(mile, lineMiles, lons), interpolate(mile, lineMiles, lats)];
  };
}

/** Miles driven at each point of the line, scaled to the route's known length. */
function milesAlong(line: LonLat[], totalMiles: number): number[] {
  const lengths = [0];

  for (let i = 1; i < line.length; i++) {
    lengths.push(lengths[i - 1] + distance(line[i - 1], line[i]));
  }

  const totalLength = lengths[lengths.length - 1];

  return lengths.map((length) => (length / totalLength) * totalMiles);
}

/** Good enough between neighboring points of a line: degrees, corrected for latitude. */
function distance([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  return Math.hypot((lon2 - lon1) * Math.cos(toRadians(lat1)), lat2 - lat1);
}
