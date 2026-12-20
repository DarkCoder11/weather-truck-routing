import Box from "@mui/material/Box";
import { memo } from "react";

import type { Checkpoint, Route } from "../api";
import { localTime } from "../format";
import { NUMERIC_FONT } from "../theme";
import { RiskBadge } from "./RiskBadge";

interface Props {
  route: Route;
  onCheckpoint: (routeId: string, index: number | null, move?: boolean) => void;
}

/** Plain table markup: a long trip at 10 miles has hundreds of rows. */
export const CheckpointTable = memo(function CheckpointTable({ route, onCheckpoint }: Props) {
  return (
    <Box
      component="table"
      sx={{
        width: "100%",
        borderCollapse: "collapse",
        fontSize: "0.875rem",
        "& th": { textAlign: "left", fontWeight: 600, color: "text.secondary", py: 0.75 },
        "& td": {
          borderTop: 1,
          borderColor: "divider",
          py: 0.5,
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
        },
        "& th, & td": { pr: 1, "&:last-child": { pr: 0 } },
        "& td:first-of-type": { fontFamily: NUMERIC_FONT, fontWeight: 600, fontSize: "1rem" },
        "& tbody tr:hover": { bgcolor: "#e7efef" },
        "& button": {
          font: "inherit",
          color: "inherit",
          background: "none",
          border: 0,
          p: 0,
          minHeight: 28,
          cursor: "pointer",
          textDecoration: "underline",
          textDecorationColor: "#9db4b8",
          textUnderlineOffset: 3,
        },
      }}
    >
      <thead>
        <tr>
          <th scope="col">Mile</th>
          <th scope="col">Arrival</th>
          <th scope="col">Wind</th>
          <th scope="col">Rain</th>
          <th scope="col">Snow</th>
          <th scope="col">Risk</th>
        </tr>
      </thead>
      <tbody onMouseLeave={() => onCheckpoint(route.id, null)}>
        {route.checkpoints.map((checkpoint, index) => (
          <tr key={checkpoint.mile} onMouseEnter={() => onCheckpoint(route.id, index)}>
            <td>
              <button
                type="button"
                aria-label={`Show mile ${Math.round(checkpoint.mile)} on the map`}
                onClick={() => onCheckpoint(route.id, index, true)}
              >
                {Math.round(checkpoint.mile)}
              </button>
            </td>
            <td>{localTime(checkpoint.eta, checkpoint, false)}</td>
            <td>{checkpoint.weather.wind_mph}</td>
            <td>{amount(checkpoint.weather.rain_in_hr)}</td>
            <td>{amount(checkpoint.weather.snow_in_hr)}</td>
            <td>
              <RiskBadge level={checkpoint.risk} />
            </td>
          </tr>
        ))}
      </tbody>
    </Box>
  );
});

const amount = (inches: number) => (inches > 0 ? inches.toFixed(2) : "0");

export function describeWeather(weather: Checkpoint["weather"]): string {
  const parts = [`Wind ${weather.wind_mph} mph`];
  if (weather.rain_in_hr > 0) parts.push(`rain ${weather.rain_in_hr.toFixed(2)} in/hr`);
  if (weather.snow_in_hr > 0) parts.push(`snow ${weather.snow_in_hr.toFixed(2)} in/hr`);
  return parts.join(", ");
}
