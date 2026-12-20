"""Truck routes of any length, driven in legs when one request cannot cover the trip."""

import math
from itertools import pairwise

import numpy as np

from trips.domain.geometry import haversine_miles, heading_degrees, longitude_squash
from trips.domain.route_line import RouteLine
from trips.providers.osrm import request_highway
from trips.providers.valhalla import MAX_REQUEST_MI, Stop, request_truck_routes

LEG_MI = 800  # longer trips are cut into legs of about this length


def truck_routes(stops: list[Stop], load_lb: int, alternates: int = 0) -> list[RouteLine]:
    """Truck routes through the stops, fastest first. Long trips have no alternatives."""
    if _path_miles(stops) <= MAX_REQUEST_MI:
        return request_truck_routes(stops, load_lb, alternates)

    legs = [
        request_truck_routes([start, end], load_lb)[0] for start, end in pairwise(_split_long_gaps(stops))
    ]

    return [RouteLine.join(legs)]


def _path_miles(stops: list[Stop]) -> float:
    return float(sum(haversine_miles(a.lat, a.lon, b.lat, b.lon) for a, b in pairwise(stops)))


def _split_long_gaps(stops: list[Stop]) -> list[Stop]:
    """Add points on the main highway wherever two stops are too far apart for one request."""
    result = [stops[0]]

    for start, end in pairwise(stops):
        if _path_miles([start, end]) > MAX_REQUEST_MI:
            result += _highway_stops(start, end)

        result.append(end)

    return result


def _highway_stops(start: Stop, end: Stop) -> list[Stop]:
    highway = request_highway(start.lat, start.lon, end.lat, end.lon)
    leg_count = math.ceil(highway.distance_mi / LEG_MI)
    cuts = np.linspace(0, highway.distance_mi, leg_count + 1)[1:-1]

    return [_stop_on(highway, mile) for mile in cuts]


def _stop_on(highway: RouteLine, mile: float) -> Stop:
    lat, lon = map(float, highway.position_at(mile))
    next_lat, next_lon = map(float, highway.position_at(mile + 0.1))

    north = next_lat - lat
    east = (next_lon - lon) * longitude_squash(lat)

    return Stop(lat, lon, heading_degrees(north, east))
