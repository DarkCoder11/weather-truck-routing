import Box from "@mui/material/Box";

import type { Route } from "../api";
import { RISK } from "../risk";

interface Props {
  route: Route;
  onHover: (index: number | null) => void;
}

/** The route from start to finish as one bar, colored by risk. Hovering points at the map. */
export function RiskStrip({ route, onHover }: Props) {
  return (
    <Box
      aria-hidden
      onMouseLeave={() => onHover(null)}
      sx={{
        display: "flex",
        height: 12,
        borderRadius: 1,
        overflow: "hidden",
        "& > span:hover": { filter: "brightness(0.85)" },
      }}
    >
      {route.checkpoints.map((checkpoint, index) => (
        <span
          key={checkpoint.mile}
          onMouseEnter={() => onHover(index)}
          style={{ flexGrow: checkpoint.covers_mi, flexBasis: 0, background: RISK[checkpoint.risk].color }}
        />
      ))}
    </Box>
  );
}
