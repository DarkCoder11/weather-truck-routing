import PauseIcon from "@mui/icons-material/Pause";
import PlayIcon from "@mui/icons-material/PlayArrow";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";

import type { HeatLayer } from "@/entities/forecast";
import type { PlannedTrip } from "@/features/plan-trip";
import { NUMERIC_FONT } from "@/shared/config";
import { localTime } from "@/shared/lib";

import type { TripMap } from "../lib/TripMap";
import { usePlayback } from "../model/usePlayback";
import { HeatmapLegend } from "./HeatmapLegend";
import { LayerSwitch } from "./LayerSwitch";

const MS_PER_HOUR = 3_600_000;
const STEP_HOURS = 0.25;
const PLAYING_STEP_HOURS = 0.01; // fine enough for the thumb to glide
const MARKS = [0, 12, 24, 36, 48].map((hour) => ({ value: hour, label: `${hour} h` }));

interface ForecastDockProps {
  map: TripMap;
  trip: PlannedTrip;
}

/** The controls for the heatmap: layer, time slider and legend. */
export function ForecastDock({ map, trip }: ForecastDockProps) {
  const { heatmap, departure } = trip.plan;
  const { hour, isPlaying, togglePlay, seek } = usePlayback(heatmap.hours);
  const [layer, setLayer] = useState<HeatLayer>("risk");

  useEffect(() => map.setHeatmap({ layer, hour }), [map, trip, layer, hour]);

  const time = localTime(Date.parse(departure) + hour * MS_PER_HOUR, trip.request.origin);

  return (
    <Paper
      role="group"
      aria-label="Weather forecast"
      elevation={4}
      sx={{
        position: "absolute",
        zIndex: 2,
        bottom: { xs: 8, sm: 28 },
        left: 0,
        right: 0,
        mx: "auto",
        width: "min(720px, calc(100% - 16px))",
        px: { xs: 1.5, sm: 2.5 },
        pt: 1.5,
        pb: 1.25,
      }}
    >
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography
          sx={{ fontFamily: NUMERIC_FONT, fontSize: "1.125rem", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
        >
          {time}
          <Typography component="span" color="text.secondary" sx={{ ml: 1, fontSize: "0.9375rem" }}>
            {Math.round(hour)} h after departure
          </Typography>
        </Typography>

        <LayerSwitch value={layer} onChange={setLayer} />
      </Box>

      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2.5, mt: 0.5 }}>
        <IconButton
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause forecast" : "Play forecast"}
          color="primary"
          sx={{ mt: -0.75, ml: -1 }}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </IconButton>

        <Slider
          value={hour}
          min={0}
          max={heatmap.hours}
          step={isPlaying ? PLAYING_STEP_HOURS : STEP_HOURS}
          marks={MARKS}
          onChange={(_, value) => seek(value as number)}
          aria-label="Forecast hour"
          getAriaValueText={(value) => `${Math.round(value)} hours after departure, ${time}`}
          sx={{ mr: 1.5, "& .MuiSlider-track, & .MuiSlider-thumb": { transition: "none" } }}
        />
      </Box>

      <HeatmapLegend layer={layer} legend={heatmap.legend} />
    </Paper>
  );
}
