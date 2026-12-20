import Box from "@mui/material/Box";

import type { RiskLevel } from "../api";
import { RISK } from "../risk";

/** A color dot plus the level's name, so color is never the only signal. */
export function RiskBadge({ level }: { level: RiskLevel }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, whiteSpace: "nowrap" }}>
      <Box component="span" sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: RISK[level].color }} />
      {RISK[level].label}
    </Box>
  );
}
