import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { PlaceField } from "@/entities/place";
import { dayjs } from "@/shared/lib";

import { departureTimezone, latestDeparture } from "../model/tripForm";
import type { TripRequest } from "../model/types";
import { useTripForm } from "../model/useTripForm";
import { IntervalPicker } from "./IntervalPicker";

interface TripFormProps {
  isPlanning: boolean;
  onSubmit: (trip: TripRequest) => void;
}

export function TripForm({ isPlanning, onSubmit }: TripFormProps) {
  const { values, errors, change, changeOrigin, submit } = useTripForm(onSubmit);
  const { origin, destination, departure, load, interval } = values;

  return (
    <Box component="form" noValidate onSubmit={submit} sx={{ display: "grid", gap: 2, p: 2.5 }}>
      <PlaceField label="Origin" value={origin} error={errors.origin} onChange={changeOrigin} />

      <PlaceField
        label="Destination"
        value={destination}
        error={errors.destination}
        onChange={(place) => change({ destination: place })}
      />

      <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 1.5 }}>
        <DateTimePicker
          label="Departure"
          value={departure}
          timezone={departureTimezone(origin)}
          disablePast
          maxDateTime={latestDeparture()}
          onChange={(value) => change({ departure: value ?? dayjs(null) })}
          slotProps={{
            textField: {
              size: "small",
              error: Boolean(errors.departure),
              helperText: errors.departure ?? "Local time at origin",
            },
          }}
        />

        <TextField
          label="Load weight"
          size="small"
          value={load}
          error={Boolean(errors.load)}
          helperText={errors.load ?? "Cargo only"}
          onChange={(event) => change({ load: event.target.value.replace(/\D/g, "") })}
          slotProps={{
            htmlInput: { inputMode: "numeric" },
            input: { endAdornment: <InputAdornment position="end">lb</InputAdornment> },
          }}
        />
      </Box>

      <IntervalPicker value={interval} onChange={(nextInterval) => change({ interval: nextInterval })} />

      <Button type="submit" variant="contained" size="large" loading={isPlanning} loadingPosition="start">
        {isPlanning ? "Checking routes and forecasts" : "Compare routes"}
      </Button>
    </Box>
  );
}
