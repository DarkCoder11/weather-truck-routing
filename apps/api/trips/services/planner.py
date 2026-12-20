"""Puts a trip together: routes, checkpoints, weather, risk, recommendation, heatmap."""

from datetime import UTC, datetime, timedelta

import numpy as np

from . import risk
from .corridor import corridor_points, corridor_radius_mi
from .geometry import RouteLine
from .recommendation import recommend
from .risk import Risk
from .routing import find_routes
from .weather import Forecast, Point, fetch_forecasts, snap

HEATMAP_HOURS = 48
HEATMAP_CHECKPOINT_MI = 25  # closer checkpoints add size to the heatmap, not detail


def plan_trip(origin: dict, destination: dict, departure: datetime, load_lb: int, interval_mi: int) -> dict:
    routes = find_routes(origin, destination, load_lb)
    miles = [checkpoint_miles(route.distance_mi, interval_mi) for route in routes]
    route_points = [_weather_points(route, route_miles) for route, route_miles in zip(routes, miles)]

    # The heatmap reuses checkpoint forecasts, so it always agrees with the route colors.
    stride = max(1, round(HEATMAP_CHECKPOINT_MI / interval_mi))
    heat_points = {point for points in route_points for point in [*points[::stride], points[-1]]}
    heat_points |= set(corridor_points(routes, heat_points))

    points = heat_points.union(*route_points)
    last_arrival = departure + timedelta(seconds=max(route.duration_s for route in routes))
    end = max(last_arrival, departure + timedelta(hours=HEATMAP_HOURS))
    forecasts = fetch_forecasts(points, departure, end)

    assessed = [
        _assess_route(route_id, route, route_miles, weather_points, departure, load_lb, forecasts)
        for route_id, route, route_miles, weather_points in zip("ABC", routes, miles, route_points)
    ]
    return {
        "departure": departure.astimezone(UTC),
        "routes": assessed,
        "recommendation": recommend(assessed),
        "heatmap": {
            "radius_mi": corridor_radius_mi(routes),
            **_heatmap(sorted(heat_points), forecasts, departure, load_lb),
        },
    }


def checkpoint_miles(distance_mi: float, interval_mi: int) -> np.ndarray:
    """Every interval from the origin, always ending at the destination.

    A last interval within a mile of the destination is left out, they are the same place.
    """
    regular = np.arange(0, distance_mi, interval_mi, dtype=float)
    return np.append(regular[(regular == 0) | (regular < distance_mi - 1)], distance_mi)


def _weather_points(route: RouteLine, miles: np.ndarray) -> list[Point]:
    return [snap(lat, lon) for lat, lon in zip(*route.position_at(miles))]


def _assess_route(route_id, route, miles, weather_points, departure, load_lb, forecasts) -> dict:
    # Each checkpoint speaks for the road halfway to its neighbours, so the covered
    # miles always add up to the length of the route.
    bounds = np.concatenate([[0], (miles[:-1] + miles[1:]) / 2, [route.distance_mi]])
    lats, lons = route.position_at(miles)
    etas = departure.timestamp() + route.seconds_at(miles)
    checkpoints = [
        {
            "mile": round(float(mile), 1),
            "lat": round(float(lat), 5),
            "lon": round(float(lon), 5),
            "eta": datetime.fromtimestamp(eta, UTC),
            "covers_mi": float(end - start),
            "path": route.path_between(start, end),
            **assess_weather(forecasts[point].at(eta), load_lb),
        }
        for mile, lat, lon, eta, start, end, point in zip(
            miles, lats, lons, etas, bounds[:-1], bounds[1:], weather_points
        )
    ]
    return {"id": route_id, "summary": _summarise(route, checkpoints, departure), "checkpoints": checkpoints}


def assess_weather(weather: dict, load_lb: int) -> dict:
    """Classify one checkpoint. The worst hazard sets the level."""
    weather = {name: float(value) for name, value in weather.items()}
    hazards = {
        "wind": risk.wind_risk(weather["wind_mph"], load_lb),
        "rain": risk.rain_risk(weather["rain_in_hr"]),
        "snow": risk.snow_risk(weather["snow_in_hr"]),
    }
    worst = max(hazards.values())
    return {
        "weather": weather,
        "risk": worst.name,
        "causes": [name for name, level in hazards.items() if level == worst and worst > Risk.LOW],
    }


def _summarise(route: RouteLine, checkpoints: list[dict], departure: datetime) -> dict:
    miles_by_risk = {level.name: 0.0 for level in Risk}
    for checkpoint in checkpoints:
        miles_by_risk[checkpoint["risk"]] += checkpoint["covers_mi"]
    weighted = sum(Risk[name] * miles for name, miles in miles_by_risk.items())
    return {
        "distance_mi": round(route.distance_mi, 1),
        "duration_s": round(route.duration_s),
        "arrival": departure.astimezone(UTC) + timedelta(seconds=round(route.duration_s)),
        "miles_by_risk": {name: round(miles, 1) for name, miles in miles_by_risk.items()},
        # One decimal, as shown to the driver. Finer differences mostly reflect route length:
        # the same risky miles average out lower on a longer route.
        "average_risk": round(weighted / route.distance_mi, 1),
        "max_risk": max(Risk[checkpoint["risk"]] for checkpoint in checkpoints).name,
    }


def _heatmap(
    points: list[Point], forecasts: dict[Point, Forecast], departure: datetime, load_lb: int
) -> dict:
    """Severity (0-4) per layer, as one list of hourly values for each point."""
    hours = departure.timestamp() + np.arange(HEATMAP_HOURS + 1) * 3600
    weather = [forecasts[point].at(hours) for point in points]
    wind, rain, snow = (
        np.array([at_point[name] for at_point in weather])
        for name in ("wind_mph", "rain_in_hr", "snow_in_hr")
    )
    layers = risk.severity(wind, rain, snow, load_lb)
    return {
        "hours": HEATMAP_HOURS,
        "points": points,
        "legend": risk.legend(load_lb),
        "layers": {name: values.round(2).tolist() for name, values in layers.items()},
    }
