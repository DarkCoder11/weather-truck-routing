"""Finds three clearly different truck routes for a trip."""

from django.core.cache import cache

from trips.domain.geometry import heading_degrees, longitude_squash
from trips.domain.route_comparison import add_least_flawed, good_options
from trips.domain.route_line import RouteLine
from trips.errors import TripNotRoutable
from trips.providers.valhalla import Stop

from .truck_routes import truck_routes

ROUTE_COUNT = 3
CACHE_SECONDS = 24 * 3600

# Where detours leave the fastest route, and how far sideways, as shares of the trip length.
DETOUR_POSITIONS = (0.35, 0.65)
DETOUR_OFFSETS = (0.1, -0.1, 0.2, -0.2, 0.05, -0.05)


def find_routes(origin: dict, destination: dict, load_lb: int) -> list[RouteLine]:
    """Return up to three distinct routes, fastest first."""
    start = Stop(origin["lat"], origin["lon"])
    end = Stop(destination["lat"], destination["lon"])

    key = f"routes:{start.lat},{start.lon}:{end.lat},{end.lon}:{load_lb}"
    routes = cache.get(key)
    if routes is None:
        routes = _search(start, end, load_lb)
        cache.set(key, routes, CACHE_SECONDS)

    return routes


def _search(start: Stop, end: Stop, load_lb: int) -> list[RouteLine]:
    candidates = truck_routes([start, end], load_lb, alternates=ROUTE_COUNT - 1)

    # Valhalla often finds only one or two alternatives. Look for more by pushing the
    # route through points left or right of the fastest one.
    for offset in DETOUR_OFFSETS:
        if len(good_options(candidates)) >= ROUTE_COUNT:
            break

        detour = [start, *_sideways_stops(candidates[0], offset), end]
        try:
            candidates += truck_routes(detour, load_lb)
        except TripNotRoutable:
            continue  # a point fell in a lake or across a border, try the next one

    routes = add_least_flawed(good_options(candidates), candidates, ROUTE_COUNT)

    return sorted(routes, key=lambda route: route.duration_s)


def _sideways_stops(route: RouteLine, offset: float) -> list[Stop]:
    """Two points beside the route, square to the trip's direction, for a parallel corridor.

    A single point would give a spike: out to the point and straight back to the same highway.
    """
    north = float(route.lats[-1] - route.lats[0])
    east = float(route.lons[-1] - route.lons[0]) * longitude_squash(float(route.lats.mean()))
    heading = heading_degrees(north, east)

    stops = []
    for share in DETOUR_POSITIONS:
        lat, lon = map(float, route.position_at(route.distance_mi * share))
        stops.append(Stop(lat + east * offset, lon - north * offset / longitude_squash(lat), heading))

    return stops
