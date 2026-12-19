import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import dayjs from "dayjs";
import { type FormEvent, useState } from "react";

import type { Interval, Place, TripRequest } from "../api";
import { timezoneAt } from "../format";
import { PlaceField } from "./PlaceField";

const CHICAGO: Place = { label: "Chicago, Illinois", lat: 41.87556, lon: -87.62442 };
const DENVER: Place = { label: "Denver, Colorado", lat: 39.73924, lon: -104.98486 };
const INTERVALS: Interval[] = [10, 25, 50];
const MAX_LOAD_LB = 80_000;
const MAX_DAYS_AHEAD = 8;

interface Props {
  loading: boolean;
  onSubmit: (trip: TripRequest) => void;
}

export function TripForm({ loading, onSubmit }: Props) {
  const [origin, setOrigin] = useState<Place | null>(CHICAGO);
  const [destination, setDestination] = useState<Place | null>(DENVER);
  const [departure, setDeparture] = useState(() => dayjs().tz(timezoneAt(CHICAGO)).add(1, "hour").startOf("hour"));
  const [load, setLoad] = useState("42000");
  const [interval, setInterval] = useState<Interval>(25);
  const [attempted, setAttempted] = useState(false);

  const zone = origin ? timezoneAt(origin) : departure.tz().format("z");
  const loadLb = Number(load);
  const errors = {
    origin: !origin && "Choose a place from the list",
    destination: !destination && "Choose a place from the list",
    departure:
      (!departure.isValid() && "Enter a date and time") ||
      (departure.isBefore(dayjs().subtract(1, "hour")) && "Departure is in the past") ||
      (departure.isAfter(dayjs().add(MAX_DAYS_AHEAD, "day")) && `Choose a day within ${MAX_DAYS_AHEAD} days`),
    load: (load === "" || !Number.isInteger(loadLb) || loadLb < 0 || loadLb > MAX_LOAD_LB) && "0 to 80,000 lb",
  };

  function changeOrigin(place: Place | null) {
    setOrigin(place);
    // 8:00 stays 8:00 when the origin moves to another time zone.
    if (place) setDeparture((current) => current.tz(timezoneAt(place), true));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    if (Object.values(errors).some(Boolean)) return;
    onSubmit({
      origin: origin!,
      destination: destination!,
      departure: departure.toISOString(),
      load_lb: loadLb,
      interval_mi: interval,
    });
  }

  return (
    <Box component="form" noValidate onSubmit={submit} sx={{ display: "grid", gap: 2, p: 2.5 }}>
      <PlaceField label="Origin" value={origin} onChange={changeOrigin} error={attempted && errors.origin} />
      <PlaceField
        label="Destination"
        value={destination}
        onChange={setDestination}
        error={attempted && errors.destination}
      />
      <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 1.5 }}>
        <DateTimePicker
          label="Departure"
          value={departure}
          timezone={zone}
          onChange={(value) => setDeparture(value ?? dayjs(null))}
          disablePast
          maxDateTime={dayjs().add(MAX_DAYS_AHEAD, "day")}
          slotProps={{
            textField: {
              size: "small",
              error: Boolean(errors.departure),
              helperText: errors.departure || "Local time at origin",
            },
          }}
        />
        <TextField
          label="Load weight"
          size="small"
          value={load}
          onChange={(event) => setLoad(event.target.value.replace(/\D/g, ""))}
          error={Boolean(errors.load)}
          helperText={errors.load || "Cargo only"}
          slotProps={{
            htmlInput: { inputMode: "numeric" },
            input: { endAdornment: <InputAdornment position="end">lb</InputAdornment> },
          }}
        />
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Typography id="interval-label" sx={{ fontSize: "0.9375rem" }}>
          Check weather every
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={interval}
          onChange={(_, value: Interval | null) => value && setInterval(value)}
          aria-labelledby="interval-label"
        >
          {INTERVALS.map((value) => (
            <ToggleButton key={value} value={value} sx={{ px: 1.75 }}>
              {value} mi
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
      <Button type="submit" variant="contained" size="large" loading={loading} loadingPosition="start">
        {loading ? "Checking routes and forecasts" : "Compare routes"}
      </Button>
    </Box>
  );
}
