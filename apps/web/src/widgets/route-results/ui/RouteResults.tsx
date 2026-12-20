import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import { type CheckpointHandler, CheckpointTable, RouteCard } from "@/entities/route";
import type { PlannedTrip } from "@/features/plan-trip";
import { formatNumber, localTime } from "@/shared/lib";

const EXPECTED_ROUTES = 3;

interface RouteResultsProps {
  trip: PlannedTrip;
  selectedRouteId: string;
  onSelect: (routeId: string) => void;
  onCheckpoint: CheckpointHandler;
}

/** The recommendation, the routes from best to worst, and the checkpoints of the selected one. */
export function RouteResults({ trip, selectedRouteId, onSelect, onCheckpoint }: RouteResultsProps) {
  const { plan, request } = trip;
  const { route_id: recommendedId, ranking, reason } = plan.recommendation;

  const findRoute = (routeId: string) => plan.routes.find(({ id }) => id === routeId)!;
  const selectedRoute = findRoute(selectedRouteId);

  return (
    <Box sx={{ px: 2.5, pb: 3, pt: { xs: 2.5, md: 0 }, display: "grid", gap: 1.5 }}>
      <Box>
        <Typography component="h2" sx={{ fontSize: "1.125rem", fontWeight: 600, textWrap: "balance" }}>
          {request.origin.label} to {request.destination.label}
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: "0.9375rem" }}>
          {formatNumber(request.load_lb)} lb, departs {localTime(plan.departure, request.origin)}
        </Typography>
      </Box>

      <Alert severity={recommendedId ? "success" : "error"}>{reason}</Alert>

      {plan.routes.length < EXPECTED_ROUTES && (
        <Alert severity="info">Only {plan.routes.length} clearly different truck routes exist for this trip.</Alert>
      )}

      {ranking.map((routeId) => (
        <RouteCard
          key={routeId}
          route={findRoute(routeId)}
          isSelected={routeId === selectedRouteId}
          isRecommended={routeId === recommendedId}
          onSelect={() => onSelect(routeId)}
          onHover={(index) => onCheckpoint(routeId, index)}
        />
      ))}

      <Typography color="text.secondary" sx={{ fontSize: "0.875rem" }}>
        Times are driving time only, without rest stops.
      </Typography>

      <Box sx={{ mt: 1 }}>
        <Typography component="h2" sx={{ fontSize: "1.125rem", fontWeight: 600 }}>
          Route {selectedRoute.id} checkpoints
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: "0.875rem" }}>
          Arrival in local time at each place, wind in mph, rain and snow in inches per hour.
        </Typography>
      </Box>

      <CheckpointTable route={selectedRoute} onCheckpoint={onCheckpoint} />
    </Box>
  );
}
