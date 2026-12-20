import { expect, test } from "vitest";

import { dayjs } from "@/shared/lib";

import { departureTimezone, EXAMPLE_DESTINATION, EXAMPLE_ORIGIN, type TripFormValues, validateTrip } from "./tripForm";

const validTrip: TripFormValues = {
  origin: EXAMPLE_ORIGIN,
  destination: EXAMPLE_DESTINATION,
  departure: dayjs().add(1, "hour"),
  load: "42000",
  interval: 25,
};

const errorsFor = (changes: Partial<TripFormValues>) =>
  Object.values(validateTrip({ ...validTrip, ...changes })).filter(Boolean);

test("a complete trip has no errors, and an empty truck is allowed", () => {
  expect(errorsFor({})).toEqual([]);
  expect(errorsFor({ load: "0" })).toEqual([]);
});

test("every field explains what is wrong with it", () => {
  expect(errorsFor({ origin: null })).toEqual(["Choose a place from the list"]);
  expect(errorsFor({ load: "" })).toEqual(["0 to 80,000 lb"]);
  expect(errorsFor({ load: "80001" })).toEqual(["0 to 80,000 lb"]);
  expect(errorsFor({ departure: dayjs(null) })).toEqual(["Enter a date and time"]);
  expect(errorsFor({ departure: dayjs().subtract(2, "hour") })).toEqual(["Departure is in the past"]);
  expect(errorsFor({ departure: dayjs().add(9, "day") })).toEqual(["Choose a day within 8 days"]);
});

test("clearing the origin leaves no time zone instead of an invalid one, which crashed the page", () => {
  expect(departureTimezone(EXAMPLE_ORIGIN)).toBe("America/Chicago");
  expect(departureTimezone(null)).toBeUndefined();
});
