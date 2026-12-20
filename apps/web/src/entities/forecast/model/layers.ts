import type { HeatLayer } from "./types";

export const HEAT_LAYERS: { id: HeatLayer; label: string; unit: string }[] = [
  { id: "risk", label: "Risk", unit: "" },
  { id: "wind", label: "Wind", unit: "mph" },
  { id: "rain", label: "Rain", unit: "in/hr" },
  { id: "snow", label: "Snow", unit: "in/hr" },
];
