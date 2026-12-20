"""The main highway between two places from OSRM.

OSRM has no distance limit but no truck profile either, so it never supplies a final route.
"""

from trips.domain.geometry import decode_polyline
from trips.domain.route_line import RouteLine
from trips.errors import TripNotRoutable

from .http import request

OSRM_URL = "https://router.project-osrm.org/route/v1/driving"


def request_highway(start_lat: float, start_lon: float, end_lat: float, end_lon: float) -> RouteLine:
    response = request(
        "routing",
        "GET",
        f"{OSRM_URL}/{start_lon},{start_lat};{end_lon},{end_lat}",
        params={"overview": "full", "geometries": "polyline6"},
    )
    if response.status_code != 200:
        raise TripNotRoutable

    geometry = response.json()["routes"][0]["geometry"]

    return RouteLine.without_times(*decode_polyline(geometry))
