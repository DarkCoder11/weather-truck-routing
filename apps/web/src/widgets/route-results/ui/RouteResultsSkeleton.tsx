import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";

const ROUTE_CARDS = ["first", "second", "third"];

/** Holds the place of the results while the trip is being planned. */
export function RouteResultsSkeleton() {
  return (
    <Box sx={{ px: 2.5, pb: 3, display: "grid", gap: 1.5 }}>
      <Skeleton variant="rounded" height={48} />

      {ROUTE_CARDS.map((card) => (
        <Skeleton key={card} variant="rounded" height={154} />
      ))}
    </Box>
  );
}
