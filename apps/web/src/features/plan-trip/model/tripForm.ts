import type { Dayjs } from "dayjs";

import type { Place } from "@/entities/place";
import { dayjs, timezoneAt } from "@/shared/lib";

import type { Interval, TripRequest } from "./types";

export const INTERVALS: Interval[] = [10, 25, 50];
export const MAX_DAYS_AHEAD = 8;
const MAX_LOAD_LB = 80_000;

export const EXAMPLE_ORIGIN: Place = { label: "Chicago, Illinois", lat: 41.87556, lon: -87.62442 };
export const EXAMPLE_DESTINATION: Place = { label: "Denver, Colorado", lat: 39.73924, lon: -104.98486 };

export interface TripFormValues {
  origin: Place | null;
  destination: Place | null;
  departure: Dayjs;
  load: string;
  interval: Interval;
}

export type TripFormErrors = Partial<Record<keyof TripFormValues, string>>;

/** Departure is local time at the origin. Without one, the picker keeps the zone it already has. */
export const departureTimezone = (origin: Place | null): string | undefined =>
  origin ? timezoneAt(origin) : undefined;

export const latestDeparture = (): Dayjs => dayjs().add(MAX_DAYS_AHEAD, "day");

/** The message for every field that is not ready to send. */
export function validateTrip({ origin, destination, departure, load }: TripFormValues): TripFormErrors {
  return {
    origin: origin ? undefined : "Choose a place from the list",
    destination: destination ? undefined : "Choose a place from the list",
    departure: validateDeparture(departure),
    load: validateLoad(load),
  };
}

/** Only call this with values that passed `validateTrip`. */
export function toTripRequest({ origin, destination, departure, load, interval }: TripFormValues): TripRequest {
  return {
    origin: origin!,
    destination: destination!,
    departure: departure.toISOString(),
    load_lb: Number(load),
    interval_mi: interval,
  };
}

function validateDeparture(departure: Dayjs): string | undefined {
  if (!departure.isValid()) {
    return "Enter a date and time";
  }

  if (departure.isBefore(dayjs().subtract(1, "hour"))) {
    return "Departure is in the past";
  }

  if (departure.isAfter(latestDeparture())) {
    return `Choose a day within ${MAX_DAYS_AHEAD} days`;
  }

  return undefined;
}

function validateLoad(load: string): string | undefined {
  const isValid = load !== "" && Number(load) <= MAX_LOAD_LB;

  return isValid ? undefined : "0 to 80,000 lb";
}
