"""The 48 hours of weather severity behind the corridor heatmap."""

from datetime import datetime

import numpy as np

from trips.domain.corridor import corridor_points, corridor_radius_mi
from trips.domain.forecast import Forecast, Point
from trips.domain.risk import legend, severity
from trips.domain.route_line import RouteLine

HEATMAP_HOURS = 48
CHECKPOINT_SPACING_MI = 25  # closer checkpoints add size to the heatmap, not detail


def heatmap_points(routes: list[RouteLine], route_points: list[list[Point]], interval_mi: int) -> list[Point]:
    """Checkpoint points, filled up with a grid around the routes.

    Reusing checkpoint forecasts means the heatmap always agrees with the route colors.
    """
    stride = max(1, round(CHECKPOINT_SPACING_MI / interval_mi))

    points = set()
    for along_route in route_points:
        points.update(along_route[::stride])
        points.add(along_route[-1])

    return sorted(points.union(corridor_points(routes, points)))


def build_heatmap(
    routes: list[RouteLine],
    points: list[Point],
    forecasts: dict[Point, Forecast],
    departure: datetime,
    load_lb: int,
) -> dict:
    """Severity (0-4) per layer, as one list of hourly values for each point."""
    hours = departure.timestamp() + np.arange(HEATMAP_HOURS + 1) * 3600
    weather = [forecasts[point].at(hours) for point in points]

    layers = severity(
        wind=np.array([at_point["wind_mph"] for at_point in weather]),
        rain=np.array([at_point["rain_in_hr"] for at_point in weather]),
        snow=np.array([at_point["snow_in_hr"] for at_point in weather]),
        load_lb=load_lb,
    )

    return {
        "radius_mi": corridor_radius_mi(routes),
        "hours": HEATMAP_HOURS,
        "points": points,
        "legend": legend(load_lb),
        "layers": {name: values.round(2).tolist() for name, values in layers.items()},
    }
