import type { LonLat } from "@/shared/lib";

import type { Route } from "../model/types";

/** The whole route. Each checkpoint's stretch starts where the previous one ended. */
export function routeLine({ checkpoints }: Route): LonLat[] {
  return checkpoints.flatMap(({ path }, index) => (index === 0 ? path : path.slice(1)));
}
