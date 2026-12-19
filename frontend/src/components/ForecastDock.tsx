import PauseIcon from "@mui/icons-material/Pause";
import PlayIcon from "@mui/icons-material/PlayArrow";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Slider from "@mui/material/Slider";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";

import type { HeatLayer, Heatmap } from "../api";
import type { PlannedTrip } from "../App";
import { localTime } from "../format";
import type { TripMap } from "../map/tripMap";
import { HEAT_LAYERS, RISK, RISK_LEVELS } from "../risk";
import { NUMERIC_FONT } from "../theme";

const PLAY_HOURS_PER_SECOND = 4;
const MARKS = [0, 12, 24, 36, 48].map((hour) => ({ value: hour, label: `${hour} h` }));

export function ForecastDock({ map, trip }: { map: TripMap; trip: PlannedTrip }) {
  const { heatmap, departure } = trip.plan;
  const [hour, setHour] = useState(0);
  const [layer, setLayer] = useState<HeatLayer>("risk");
  const [playing, setPlaying] = useState(false);

  useEffect(() => map.setHeatmap(layer, hour), [map, trip, layer, hour]);

  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    let frame = requestAnimationFrame(function advance(now) {
      const step = ((now - previous) / 1000) * PLAY_HOURS_PER_SECOND;
      previous = now;
      setHour((current) => Math.min(heatmap.hours, current + step));
      frame = requestAnimationFrame(advance);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, heatmap.hours]);

  const finished = hour >= heatmap.hours;
  useEffect(() => {
    if (finished) setPlaying(false);
  }, [finished]);

  function togglePlay() {
    if (finished) setHour(0);
    setPlaying(!playing);
  }

  const time = localTime(Date.parse(departure) + hour * 3_600_000, trip.request.origin);

  return (
    <Paper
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
      role="group"
      aria-label="Weather forecast"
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
        <ToggleButtonGroup
          exclusive
          size="small"
          value={layer}
          onChange={(_, value: HeatLayer | null) => value && setLayer(value)}
          aria-label="Heatmap layer"
        >
          {(Object.keys(HEAT_LAYERS) as HeatLayer[]).map((key) => (
            <ToggleButton key={key} value={key} sx={{ px: 1.5, py: 0.375 }}>
              {HEAT_LAYERS[key].label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2.5, mt: 0.5 }}>
        <IconButton
          onClick={togglePlay}
          aria-label={playing ? "Pause forecast" : "Play forecast"}
          color="primary"
          sx={{ mt: -0.75, ml: -1 }}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </IconButton>
        <Slider
          value={hour}
          min={0}
          max={heatmap.hours}
          step={playing ? 0.01 : 0.25}
          marks={MARKS}
          onChange={(_, value) => {
            setPlaying(false);
            setHour(value as number);
          }}
          aria-label="Forecast hour"
          getAriaValueText={(value) => `${Math.round(value)} hours after departure, ${time}`}
          sx={{ mr: 1.5, "& .MuiSlider-track, & .MuiSlider-thumb": { transition: "none" } }}
        />
      </Box>
      <Legend layer={layer} heatmap={heatmap} />
    </Paper>
  );
}

function Legend({ layer, heatmap }: { layer: HeatLayer; heatmap: Heatmap }) {
  const describe = (index: number) => {
    if (layer === "risk") return `Score ${index}`;
    const start = heatmap.legend[layer][index];
    return start === null ? "Not at this load" : `From ${start} ${HEAT_LAYERS[layer].unit}`;
  };
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "2px" }}>
      {RISK_LEVELS.map((level, index) => (
        <Box
          key={level}
          sx={{ borderTop: 5, borderColor: RISK[level].color, pt: 0.25, fontSize: "0.8125rem", lineHeight: 1.3 }}
        >
          {RISK[level].label}
          <Box sx={{ color: "text.secondary", fontFamily: NUMERIC_FONT, whiteSpace: "nowrap" }}>{describe(index)}</Box>
        </Box>
      ))}
    </Box>
  );
}
