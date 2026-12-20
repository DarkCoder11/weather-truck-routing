import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export function PageHeader() {
  return (
    <Box component="header" sx={{ bgcolor: "primary.main", color: "common.white", px: 2.5, py: 2 }}>
      <Typography component="h1" sx={{ fontSize: "1.375rem", fontWeight: 600, lineHeight: 1.25 }}>
        Weather-Aware Truck Routing
      </Typography>
      <Typography sx={{ color: "#b9d6d8", fontSize: "0.9375rem" }}>
        Three truck routes, compared by the weather you will meet on each.
      </Typography>
    </Box>
  );
}
