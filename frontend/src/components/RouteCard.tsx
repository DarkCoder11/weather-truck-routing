import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";

import type { Route } from "../api";
import { duration, localTime, miles } from "../format";
import { NUMERIC_FONT } from "../theme";
import { RiskBadge } from "./RiskBadge";
import { RiskStrip } from "./RiskStrip";

interface Props {
  route: Route;
  selected: boolean;
  recommended: boolean;
  onSelect: () => void;
  onHover: (index: number | null) => void;
}

export function RouteCard({ route, selected, recommended, onSelect, onHover }: Props) {
  const { summary } = route;
  const byRisk = summary.miles_by_risk;
  // The measures that decide the ranking, in the order they are compared.
  const measures = [
    ...(byRisk.NO_TRAVEL > 0 ? [{ label: "No Travel", value: miles(byRisk.NO_TRAVEL) }] : []),
    { label: "Severe", value: miles(byRisk.SEVERE) },
    { label: "High", value: miles(byRisk.HIGH) },
    { label: "Average risk", value: `${summary.average_risk.toFixed(1)} / 4` },
  ];

  return (
    <ButtonBase
      onClick={onSelect}
      aria-pressed={selected}
      sx={{
        display: "block",
        width: "100%",
        textAlign: "left",
        p: 1.75,
        borderRadius: 1,
        bgcolor: "background.paper",
        border: 1,
        borderColor: selected ? "primary.main" : "divider",
        boxShadow: selected ? "inset 0 0 0 1px #063d4b" : "none",
        transition: "border-color 120ms",
        "&:hover": { borderColor: "primary.main" },
        "&.Mui-focusVisible": { outline: "3px solid #7fb9c2", outlineOffset: 1 },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.75 }}>
        <Typography component="h3" sx={{ fontWeight: 600 }}>
          Route {route.id}
        </Typography>
        {recommended && <Chip label="Recommended" color="success" size="small" sx={{ fontWeight: 600 }} />}
        <Box sx={{ ml: "auto", fontSize: "0.9375rem" }}>
          <RiskBadge level={summary.max_risk} />
        </Box>
      </Box>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
        <Typography sx={{ fontFamily: NUMERIC_FONT, fontSize: "1.625rem", fontWeight: 600, lineHeight: 1.2 }}>
          {duration(summary.duration_s)}
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: "0.9375rem", textAlign: "right" }}>
          {miles(summary.distance_mi)}, arrives {localTime(summary.arrival, route.checkpoints.at(-1)!)}
        </Typography>
      </Box>
      <Box sx={{ my: 1.25 }}>
        <RiskStrip route={route} onHover={onHover} />
      </Box>
      <Box component="dl" sx={{ display: "flex", justifyContent: "space-between", gap: 1.5, m: 0 }}>
        {measures.map(({ label, value }) => (
          <div key={label}>
            <Typography component="dt" color="text.secondary" sx={{ fontSize: "0.8125rem" }}>
              {label}
            </Typography>
            <Typography component="dd" sx={{ m: 0, fontFamily: NUMERIC_FONT, fontWeight: 600, fontSize: "1.0625rem" }}>
              {value}
            </Typography>
          </div>
        ))}
      </Box>
    </ButtonBase>
  );
}
