"""Truck routes from Valhalla, which knows about trucks but limits the length of a request."""

from dataclasses import dataclass

import numpy as np

from trips.domain.geometry import decode_polyline
from trips.domain.route_line import RouteLine
from trips.errors import TripNotRoutable

from .http import request

VALHALLA_URL = "https://valhalla1.openstreetmap.de/route"
MAX_REQUEST_MI = 870  # the public server refuses more than 1,500 km

TRACTOR_TRAILER_LB = 35_000  # typical empty weight, added to the load for bridge limits
LB_PER_TONNE = 2204.62


@dataclass(frozen=True)
class Stop:
    """A place the route must pass. Via points also say which way traffic should flow."""

    lat: float
    lon: float
    heading: float | None = None


def request_truck_routes(stops: list[Stop], load_lb: int, alternates: int = 0) -> list[RouteLine]:
    """The fastest truck route through the stops, followed by any alternatives."""
    gross_tonnes = round((load_lb + TRACTOR_TRAILER_LB) / LB_PER_TONNE, 1)
    body = {
        "locations": [_location(stop) for stop in stops],
        "costing": "truck",
        "costing_options": {"truck": {"weight": gross_tonnes}},
        "units": "miles",
        "directions_type": "maneuvers",
    }

    # Valhalla has no alternatives for a route through a via point.
    if alternates and len(stops) == 2:
        body["alternates"] = alternates

    response = request("routing", "POST", VALHALLA_URL, json=body)
    if response.status_code != 200:
        raise TripNotRoutable

    data = response.json()
    trips = [data["trip"], *(alternate["trip"] for alternate in data.get("alternates", []))]

    return [parse_trip(trip) for trip in trips]


def parse_trip(trip: dict) -> RouteLine:
    return RouteLine.join([_parse_leg(leg) for leg in trip["legs"]])


def _parse_leg(leg: dict) -> RouteLine:
    """Spread each maneuver's time over the miles it covers."""
    lats, lons = decode_polyline(leg["shape"])
    miles = RouteLine.without_times(lats, lons).miles

    elapsed = 0.0
    indexes, times = [0], [elapsed]
    for maneuver in leg["maneuvers"]:
        elapsed += maneuver["time"]

        if maneuver["end_shape_index"] > indexes[-1]:
            indexes.append(maneuver["end_shape_index"])
            times.append(elapsed)
        else:
            times[-1] = elapsed

    return RouteLine(lats, lons, np.interp(miles, miles[indexes], times))


def _location(stop: Stop) -> dict:
    location = {"lat": stop.lat, "lon": stop.lon}
    if stop.heading is None:
        return location

    # A via point: join the highway in the direction of travel and do not turn around there.
    return location | {
        "type": "through",
        "heading": stop.heading,
        "heading_tolerance": 80,
        "search_filter": {"min_road_class": "trunk"},
    }
