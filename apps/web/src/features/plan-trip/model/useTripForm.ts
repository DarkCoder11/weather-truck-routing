import { type FormEvent, useState } from "react";

import type { Place } from "@/entities/place";
import { dayjs, timezoneAt } from "@/shared/lib";

import {
  EXAMPLE_DESTINATION,
  EXAMPLE_ORIGIN,
  toTripRequest,
  type TripFormErrors,
  type TripFormValues,
  validateTrip,
} from "./tripForm";
import type { TripRequest } from "./types";

export function useTripForm(onSubmit: (trip: TripRequest) => void) {
  const [values, setValues] = useState(exampleTrip);
  const [wasSubmitted, setWasSubmitted] = useState(false);
  const errors = validateTrip(values);

  const change = (changes: Partial<TripFormValues>) => setValues((current) => ({ ...current, ...changes }));

  function changeOrigin(origin: Place | null) {
    // 8:00 stays 8:00 when the origin moves to another time zone.
    const departure = origin ? values.departure.tz(timezoneAt(origin), true) : values.departure;

    change({ origin, departure });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setWasSubmitted(true);

    if (!Object.values(errors).some(Boolean)) {
      onSubmit(toTripRequest(values));
    }
  }

  return { values, errors: visibleErrors(errors, wasSubmitted), change, changeOrigin, submit };
}

function exampleTrip(): TripFormValues {
  const nextHour = dayjs().tz(timezoneAt(EXAMPLE_ORIGIN)).add(1, "hour").startOf("hour");

  return {
    origin: EXAMPLE_ORIGIN,
    destination: EXAMPLE_DESTINATION,
    departure: nextHour,
    load: "42000",
    interval: 25,
  };
}

/** A place is empty while the driver types, so that error waits until they submit. */
function visibleErrors(errors: TripFormErrors, wasSubmitted: boolean): TripFormErrors {
  return wasSubmitted ? errors : { ...errors, origin: undefined, destination: undefined };
}
