import type { Weather } from "../model/types";

/** Such as "Wind 12.2 mph, snow 0.50 in/hr". Rain and snow are left out when there is none. */
export function describeWeather({ wind_mph, rain_in_hr, snow_in_hr }: Weather): string {
  const parts = [`Wind ${wind_mph} mph`];

  if (rain_in_hr > 0) {
    parts.push(`rain ${rain_in_hr.toFixed(2)} in/hr`);
  }

  if (snow_in_hr > 0) {
    parts.push(`snow ${snow_in_hr.toFixed(2)} in/hr`);
  }

  return parts.join(", ");
}
