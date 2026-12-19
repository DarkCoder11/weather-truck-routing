import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";

import type { PlannedTrip } from "../App";
import { localTime } from "../format";
import { CheckpointTable } from "./CheckpointTable";
import { RouteCard } from "./RouteCard";

interface Props {
  trip: PlannedTrip;
  selectedId: string;
  onSelect: (routeId: string) => void;
  onCheckpoint: (routeId: string, index: number | null, move?: boolean) => void;
}

export function RouteResults({ trip, selectedId, onSelect, onCheckpoint }: Props) {
  const { plan, request } = trip;
  const { route_id: bestId, ranking, reason } = plan.recommendation;
  const ranked = ranking.map((id) => plan.routes.find((route) => route.id === id)!);
  const selected = plan.routes.find((route) => route.id === selectedId)!;

  return (
    <Box sx={{ px: 2.5, pb: 3, pt: { xs: 2.5, md: 0 }, display: "grid", gap: 1.5 }}>
      <Box>
        <Typography component="h2" sx={{ fontSize: "1.125rem", fontWeight: 600, textWrap: "balance" }}>
          {request.origin.label} to {request.destination.label}
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: "0.9375rem" }}>
          {request.load_lb.toLocaleString("en-US")} lb, departs {localTime(plan.departure, request.origin)}
        </Typography>
      </Box>
      <Alert severity={bestId ? "success" : "error"}>{reason}</Alert>
      {plan.routes.length < 3 && (
        <Alert severity="info">Only {plan.routes.length} clearly different truck routes exist for this trip.</Alert>
      )}
      {ranked.map((route) => (
        <RouteCard
          key={route.id}
          route={route}
          selected={route.id === selectedId}
          recommended={route.id === bestId}
          onSelect={() => onSelect(route.id)}
          onHover={(index) => onCheckpoint(route.id, index)}
        />
      ))}
      <Typography color="text.secondary" sx={{ fontSize: "0.875rem" }}>
        Times are driving time only, without rest stops.
      </Typography>
      <Box sx={{ mt: 1 }}>
        <Typography component="h2" sx={{ fontSize: "1.125rem", fontWeight: 600 }}>
          Route {selected.id} checkpoints
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: "0.875rem" }}>
          Arrival in local time at each place, wind in mph, rain and snow in inches per hour.
        </Typography>
      </Box>
      <CheckpointTable route={selected} onCheckpoint={onCheckpoint} />
    </Box>
  );
}

export function RouteResultsSkeleton() {
  return (
    <Box sx={{ px: 2.5, pb: 3, display: "grid", gap: 1.5 }}>
      <Skeleton variant="rounded" height={48} />
      {[0, 1, 2].map((key) => (
        <Skeleton key={key} variant="rounded" height={154} />
      ))}
    </Box>
  );
}
