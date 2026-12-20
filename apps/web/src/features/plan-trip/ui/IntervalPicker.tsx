import Box from "@mui/material/Box";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useId } from "react";

import { INTERVALS } from "../model/tripForm";
import type { Interval } from "../model/types";

interface IntervalPickerProps {
  value: Interval;
  onChange: (interval: Interval) => void;
}

export function IntervalPicker({ value, onChange }: IntervalPickerProps) {
  const labelId = useId();

  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
      <Typography id={labelId} sx={{ fontSize: "0.9375rem" }}>
        Check weather every
      </Typography>

      <ToggleButtonGroup
        exclusive
        size="small"
        value={value}
        // MUI sends null when the active button is pressed again.
        onChange={(_, interval: Interval | null) => interval && onChange(interval)}
        aria-labelledby={labelId}
      >
        {INTERVALS.map((interval) => (
          <ToggleButton key={interval} value={interval} sx={{ px: 1.75 }}>
            {interval} mi
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Box>
  );
}
