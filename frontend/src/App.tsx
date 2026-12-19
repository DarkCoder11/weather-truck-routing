import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { lazy, Suspense, useCallback, useRef, useState } from "react";

import { planTrip, type Plan, type TripRequest } from "./api";
import { RouteResults, RouteResultsSkeleton } from "./components/RouteResults";
import { TripForm } from "./components/TripForm";
import type { TripMap } from "./map/tripMap";

// The map library is the heaviest part of the app, so the form renders before it.
const MapPanel = lazy(() => import("./components/MapPanel"));

export interface PlannedTrip {
  request: TripRequest;
  plan: Plan;
}

export function App() {
  const [trip, setTrip] = useState<PlannedTrip | null>(null);
  const [selectedId, setSelectedId] = useState("A");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const map = useRef<TripMap | null>(null);

  async function submit(request: TripRequest) {
    setLoading(true);
    setError(null);
    try {
      const plan = await planTrip(request);
      setTrip({ request, plan });
      setSelectedId(plan.recommendation.ranking[0]);
    } catch (reason) {
      setError(
        reason instanceof TypeError ? "Could not reach the server. Check your connection." : (reason as Error).message,
      );
    } finally {
      setLoading(false);
    }
  }

  const showCheckpoint = useCallback(
    (routeId: string, index: number | null, move = false) => map.current?.showCheckpoint(routeId, index, move),
    [],
  );

  return (
    <Box
      component="main"
      sx={{
        display: { xs: "flex", md: "grid" },
        flexDirection: "column",
        gridTemplateColumns: "420px minmax(0, 1fr)",
        height: { md: "100dvh" },
      }}
    >
      {/* On phones the panel's children join the page flow, so the map sits between form and results. */}
      <Box sx={{ display: { xs: "contents", md: "block" }, overflowY: "auto", borderRight: 1, borderColor: "divider" }}>
        <Box component="header" sx={{ bgcolor: "primary.main", color: "common.white", px: 2.5, py: 2 }}>
          <Typography component="h1" sx={{ fontSize: "1.375rem", fontWeight: 600, lineHeight: 1.25 }}>
            Weather-Aware Truck Routing
          </Typography>
          <Typography sx={{ color: "#b9d6d8", fontSize: "0.9375rem" }}>
            Three truck routes, compared by the weather you will meet on each.
          </Typography>
        </Box>
        <TripForm loading={loading} onSubmit={submit} />
        {error && (
          <Alert severity="error" sx={{ mx: 2.5, mb: 2 }}>
            {error}
          </Alert>
        )}
        <Box sx={{ order: 1 }} aria-live="polite" aria-busy={loading}>
          {loading ? (
            <RouteResultsSkeleton />
          ) : (
            trip && (
              <RouteResults
                trip={trip}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onCheckpoint={showCheckpoint}
              />
            )
          )}
        </Box>
      </Box>
      <Box sx={{ position: "relative", height: { xs: "78svh", md: "100%" }, bgcolor: "#e6ecec" }}>
        <Suspense>
          <MapPanel ref={map} trip={trip} selectedId={selectedId} onSelect={setSelectedId} />
        </Suspense>
      </Box>
    </Box>
  );
}
