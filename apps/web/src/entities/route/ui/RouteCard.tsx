import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";

import { RiskBadge } from "@/entities/risk/@x/route";
import { INK, NUMERIC_FONT } from "@/shared/config";
import { formatDuration, formatMiles, localTime } from "@/shared/lib";

import type { Route } from "../model/types";
import { RiskStrip } from "./RiskStrip";
import { RouteMeasures } from "./RouteMeasures";

interface RouteCardProps {
  route: Route;
  isSelected: boolean;
  isRecommended: boolean;
  onSelect: () => void;
  onHover: (index: number | null) => void;
}

export function RouteCard({ route, isSelected, isRecommended, onSelect, onHover }: RouteCardProps) {
  const { id, summary, checkpoints } = route;
  const destination = checkpoints.at(-1)!;

  return (
    <ButtonBase
      onClick={onSelect}
      aria-pressed={isSelected}
      sx={{
        display: "block",
        width: "100%",
        textAlign: "left",
        p: 1.75,
        borderRadius: 1,
        bgcolor: "background.paper",
        border: 1,
        borderColor: isSelected ? "primary.main" : "divider",
        boxShadow: isSelected ? `inset 0 0 0 1px ${INK}` : "none",
        transition: "border-color 120ms",
        "&:hover": { borderColor: "primary.main" },
        "&.Mui-focusVisible": { outline: "3px solid #7fb9c2", outlineOffset: 1 },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75 }}>
        <Typography component="h3" sx={{ fontWeight: 600 }}>
          Route {id}
        </Typography>

        {isRecommended && <Chip label="Recommended" color="success" size="small" sx={{ fontWeight: 600 }} />}

        <Box sx={{ ml: "auto", fontSize: "0.9375rem" }}>
          <RiskBadge level={summary.max_risk} />
        </Box>
      </Box>

      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
        <Typography sx={{ fontFamily: NUMERIC_FONT, fontSize: "1.625rem", fontWeight: 600, lineHeight: 1.2 }}>
          {formatDuration(summary.duration_s)}
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: "0.9375rem", textAlign: "right" }}>
          {formatMiles(summary.distance_mi)}, arrives {localTime(summary.arrival, destination)}
        </Typography>
      </Box>

      <Box sx={{ my: 1.25 }}>
        <RiskStrip route={route} onHover={onHover} />
      </Box>

      <RouteMeasures summary={summary} />
    </ButtonBase>
  );
}
