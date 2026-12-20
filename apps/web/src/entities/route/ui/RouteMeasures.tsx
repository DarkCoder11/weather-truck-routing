import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import { NUMERIC_FONT } from "@/shared/config";
import { formatMiles } from "@/shared/lib";

import type { RouteSummary } from "../model/types";

/** The measures that decide the ranking, in the order they are compared. */
export function RouteMeasures({ summary }: { summary: RouteSummary }) {
  const { NO_TRAVEL, SEVERE, HIGH } = summary.miles_by_risk;

  const measures = [
    { label: "Severe", value: formatMiles(SEVERE) },
    { label: "High", value: formatMiles(HIGH) },
    { label: "Average risk", value: `${summary.average_risk.toFixed(1)} / 4` },
  ];

  if (NO_TRAVEL > 0) {
    measures.unshift({ label: "No Travel", value: formatMiles(NO_TRAVEL) });
  }

  return (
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
  );
}
