import tzLookup from "@photostructure/tz-lookup";
import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

interface Position {
  lat: number;
  lon: number;
}

export const timezoneAt = ({ lat, lon }: Position): string => tzLookup(lat, lon);

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Local time where the truck is, such as "Mon 9:40 PM CST". */
export function localTime(time: string | number, place: Position, withZone = true): string {
  const timeZone = timezoneAt(place);
  const key = `${timeZone}${withZone}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: withZone ? "short" : undefined,
    });
    formatters.set(key, formatter);
  }
  return formatter.format(new Date(time)).replace(",", "");
}

export function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const miles = (value: number): string => `${Math.round(value).toLocaleString("en-US")} mi`;
