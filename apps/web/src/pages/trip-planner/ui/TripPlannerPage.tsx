import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import { lazy, Suspense, useCallback, useRef } from "react";

import type { CheckpointHandler } from "@/entities/route";
import { TripForm, useTripPlanner } from "@/features/plan-trip";
import { RouteResults, RouteResultsSkeleton } from "@/widgets/route-results";
import type { TripMap } from "@/widgets/trip-map";

import { PageHeader } from "./PageHeader";

// The map library is the heaviest part of the app, so the form renders before it.
const TripMapPanel = lazy(async () => {
  const { TripMapPanel } = await import("@/widgets/trip-map");

  return { default: TripMapPanel };
});

export function TripPlannerPage() {
  const { trip, selectedRouteId, selectRoute, isPlanning, error, submit } = useTripPlanner();
  const map = useRef<TripMap | null>(null);

  const showCheckpoint: CheckpointHandler = useCallback((routeId, index, options) => {
    map.current?.showCheckpoint(routeId, index, options);
  }, []);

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
        <PageHeader />
        <TripForm isPlanning={isPlanning} onSubmit={submit} />

        {error && (
          <Alert severity="error" sx={{ mx: 2.5, mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box sx={{ order: 1 }} aria-live="polite" aria-busy={isPlanning}>
          {isPlanning && <RouteResultsSkeleton />}

          {!isPlanning && trip && (
            <RouteResults
              trip={trip}
              selectedRouteId={selectedRouteId}
              onSelect={selectRoute}
              onCheckpoint={showCheckpoint}
            />
          )}
        </Box>
      </Box>

      <Box sx={{ position: "relative", height: { xs: "78svh", md: "100%" }, bgcolor: "#e6ecec" }}>
        <Suspense>
          <TripMapPanel ref={map} trip={trip} selectedRouteId={selectedRouteId} onSelect={selectRoute} />
        </Suspense>
      </Box>
    </Box>
  );
}
