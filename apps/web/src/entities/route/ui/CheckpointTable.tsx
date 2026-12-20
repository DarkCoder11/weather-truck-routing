import Box from "@mui/material/Box";
import { memo } from "react";

import { RiskBadge } from "@/entities/risk/@x/route";
import { NUMERIC_FONT } from "@/shared/config";
import { localTime } from "@/shared/lib";

import type { CheckpointHandler, Route } from "../model/types";

const COLUMNS = ["Mile", "Arrival", "Wind", "Rain", "Snow", "Risk"];

const tableStyles = {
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
  // The narrowest phones have no room for the arrival on one line.
  "@media (max-width: 359px)": { "& td:nth-of-type(2)": { whiteSpace: "normal" } },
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
} as const;

interface CheckpointTableProps {
  route: Route;
  onCheckpoint: CheckpointHandler;
}

/** Plain table markup, memoized: a long trip at 10 miles has hundreds of rows. */
export const CheckpointTable = memo(function CheckpointTable({ route, onCheckpoint }: CheckpointTableProps) {
  return (
    <Box component="table" sx={tableStyles}>
      <thead>
        <tr>
          {COLUMNS.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>

      <tbody onMouseLeave={() => onCheckpoint(route.id, null)}>
        {route.checkpoints.map((checkpoint, index) => {
          const { mile, eta, weather, risk } = checkpoint;

          return (
            <tr key={mile} onMouseEnter={() => onCheckpoint(route.id, index)}>
              <td>
                <button
                  type="button"
                  aria-label={`Show mile ${Math.round(mile)} on the map`}
                  onClick={() => onCheckpoint(route.id, index, { moveMap: true })}
                >
                  {Math.round(mile)}
                </button>
              </td>
              <td>{localTime(eta, checkpoint, { withZone: false })}</td>
              <td>{weather.wind_mph}</td>
              <td>{formatAmount(weather.rain_in_hr)}</td>
              <td>{formatAmount(weather.snow_in_hr)}</td>
              <td>
                <RiskBadge level={risk} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </Box>
  );
});

const formatAmount = (inches: number): string => (inches > 0 ? inches.toFixed(2) : "0");
