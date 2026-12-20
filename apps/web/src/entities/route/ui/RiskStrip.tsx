import Box from "@mui/material/Box";

import { RISK } from "@/entities/risk/@x/route";

import type { Route } from "../model/types";

interface RiskStripProps {
  route: Route;
  onHover: (index: number | null) => void;
}

/** The route from start to finish as one bar, colored by risk. Hovering points at the map. */
export function RiskStrip({ route, onHover }: RiskStripProps) {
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
      {route.checkpoints.map(({ mile, covers_mi, risk }, index) => (
        <span
          key={mile}
          onMouseEnter={() => onHover(index)}
          style={{ flexGrow: covers_mi, flexBasis: 0, background: RISK[risk].color }}
        />
      ))}
    </Box>
  );
}
