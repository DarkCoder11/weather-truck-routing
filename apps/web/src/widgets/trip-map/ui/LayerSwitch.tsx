import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";

import { HEAT_LAYERS, type HeatLayer } from "@/entities/forecast";

interface LayerSwitchProps {
  value: HeatLayer;
  onChange: (layer: HeatLayer) => void;
}

export function LayerSwitch({ value, onChange }: LayerSwitchProps) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      // MUI sends null when the active button is pressed again.
      onChange={(_, layer: HeatLayer | null) => layer && onChange(layer)}
      aria-label="Heatmap layer"
    >
      {HEAT_LAYERS.map(({ id, label }) => (
        <ToggleButton key={id} value={id} sx={{ px: 1.5, py: 0.375 }}>
          {label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
