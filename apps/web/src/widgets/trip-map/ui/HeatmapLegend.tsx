import Box from "@mui/material/Box";

import { HEAT_LAYERS, type Heatmap, type HeatLayer } from "@/entities/forecast";
import { RISK, RISK_LEVELS } from "@/entities/risk";
import { NUMERIC_FONT } from "@/shared/config";

interface HeatmapLegendProps {
  layer: HeatLayer;
  legend: Heatmap["legend"];
}

/** The risk colors, and from which wind, rain or snow each one starts for this load. */
export function HeatmapLegend({ layer, legend }: HeatmapLegendProps) {
  const unit = HEAT_LAYERS.find(({ id }) => id === layer)!.unit;

  function describe(levelIndex: number): string {
    if (layer === "risk") {
      return `Score ${levelIndex}`;
    }

    const start = legend[layer][levelIndex];

    return start === null ? "Not at this load" : `From ${start} ${unit}`;
  }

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
