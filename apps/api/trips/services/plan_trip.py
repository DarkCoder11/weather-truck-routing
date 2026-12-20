"""Puts a trip together: routes, weather, risk, recommendation and heatmap."""

from datetime import UTC, datetime, timedelta

from trips.domain.recommendation import recommend
from trips.domain.route_line import RouteLine
from trips.providers.open_meteo import fetch_forecasts

from .checkpoints import assess_route, checkpoint_miles, weather_points
from .heatmap import HEATMAP_HOURS, build_heatmap, heatmap_points
from .route_search import find_routes

ROUTE_IDS = "ABC"


def plan_trip(origin: dict, destination: dict, departure: datetime, load_lb: int, interval_mi: int) -> dict:
    routes = find_routes(origin, destination, load_lb)
    miles = [checkpoint_miles(route.distance_mi, interval_mi) for route in routes]

    # One weather request serves both the checkpoints and the heatmap.
    route_points = [weather_points(route, route_miles) for route, route_miles in zip(routes, miles)]
    heat_points = heatmap_points(routes, route_points, interval_mi)
    forecasts = fetch_forecasts(
        points=set(heat_points).union(*route_points),
        start=departure,
        end=_forecast_end(routes, departure),
    )

    assessed = [
        {"id": route_id, **assess_route(route, route_miles, forecasts, departure, load_lb)}
        for route_id, route, route_miles in zip(ROUTE_IDS, routes, miles)
    ]

    return {
        "departure": departure.astimezone(UTC),
        "routes": assessed,
        "recommendation": recommend(assessed),
        "heatmap": build_heatmap(routes, heat_points, forecasts, departure, load_lb),
    }


def _forecast_end(routes: list[RouteLine], departure: datetime) -> datetime:
    """Late enough for the slowest truck and for the last hour on the slider."""
    last_arrival = departure + timedelta(seconds=max(route.duration_s for route in routes))
    last_slider_hour = departure + timedelta(hours=HEATMAP_HOURS)

    return max(last_arrival, last_slider_hour)
