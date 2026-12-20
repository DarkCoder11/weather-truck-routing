"""Places checkpoints along a route and judges the weather at each of them."""

from datetime import UTC, datetime, timedelta

import numpy as np

from trips.domain.forecast import Forecast, Point, snap
from trips.domain.risk import Risk, classify_weather
from trips.domain.route_line import RouteLine

SAME_PLACE_MI = 1


def checkpoint_miles(distance_mi: float, interval_mi: int) -> np.ndarray:
    """Every interval from the origin, always ending at the destination.

    A last interval within a mile of the destination is left out, they are the same place.
    """
    regular = np.arange(0, distance_mi, interval_mi, dtype=float)
    is_separate = (regular == 0) | (regular < distance_mi - SAME_PLACE_MI)

    return np.append(regular[is_separate], distance_mi)


def weather_points(route: RouteLine, miles: np.ndarray) -> list[Point]:
    """The forecast point that speaks for each checkpoint."""
    return [snap(lat, lon) for lat, lon in zip(*route.position_at(miles))]


def assess_route(
    route: RouteLine,
    miles: np.ndarray,
    forecasts: dict[Point, Forecast],
    departure: datetime,
    load_lb: int,
) -> dict:
    """Checkpoints with arrival time, weather and risk, plus the totals for the route."""
    checkpoints = _assess_checkpoints(route, miles, forecasts, departure, load_lb)

    return {"summary": _summarise(route, checkpoints, departure), "checkpoints": checkpoints}


def _assess_checkpoints(route, miles, forecasts, departure, load_lb) -> list[dict]:
    # Each checkpoint speaks for the road halfway to its neighbors, so the covered
    # miles always add up to the length of the route.
    halfway = (miles[:-1] + miles[1:]) / 2
    starts = [0, *halfway]
    ends = [*halfway, route.distance_mi]

    lats, lons = route.position_at(miles)
    etas = departure.timestamp() + route.seconds_at(miles)
    points = weather_points(route, miles)

    return [
        {
            "mile": round(float(mile), 1),
            "lat": round(float(lat), 5),
            "lon": round(float(lon), 5),
            "eta": datetime.fromtimestamp(eta, UTC),
            "covers_mi": float(end - start),
            "path": route.path_between(start, end),
            **classify_weather(forecasts[point].at(eta), load_lb),
        }
        for mile, lat, lon, eta, start, end, point in zip(miles, lats, lons, etas, starts, ends, points)
    ]


def _summarise(route: RouteLine, checkpoints: list[dict], departure: datetime) -> dict:
    miles_by_risk = {level.name: 0.0 for level in Risk}
    for checkpoint in checkpoints:
        miles_by_risk[checkpoint["risk"]] += checkpoint["covers_mi"]

    risk_miles = sum(Risk[name] * miles for name, miles in miles_by_risk.items())
    duration_s = round(route.duration_s)

    return {
        "distance_mi": round(route.distance_mi, 1),
        "duration_s": duration_s,
        "arrival": departure.astimezone(UTC) + timedelta(seconds=duration_s),
        "miles_by_risk": {name: round(miles, 1) for name, miles in miles_by_risk.items()},
        # One decimal, as shown to the driver. Finer differences mostly reflect route length:
        # the same risky miles average out lower on a longer route.
        "average_risk": round(risk_miles / route.distance_mi, 1),
        "max_risk": max(Risk[checkpoint["risk"]] for checkpoint in checkpoints).name,
    }
