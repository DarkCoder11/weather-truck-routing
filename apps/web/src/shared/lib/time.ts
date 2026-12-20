import tzLookup from "@photostructure/tz-lookup";

import type { Position } from "./geo";

const formatters = new Map<string, Intl.DateTimeFormat>();

export const timezoneAt = ({ lat, lon }: Position): string => tzLookup(lat, lon);

/** Local time at a place, such as "Mon 9:40 PM CST". */
export function localTime(time: string | number, place: Position, { withZone = true } = {}): string {
  const formatter = formatterFor(timezoneAt(place), withZone);

  return formatter.format(new Date(time)).replace(",", "");
}

/** Creating a formatter is slow, and a long trip formats hundreds of times. */
function formatterFor(timeZone: string, withZone: boolean): Intl.DateTimeFormat {
  const key = `${timeZone}${withZone}`;
  const existing = formatters.get(key);

  if (existing) {
    return existing;
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: withZone ? "short" : undefined,
  });
  formatters.set(key, formatter);

  return formatter;
}
