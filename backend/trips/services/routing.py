"""Three distinct truck routes from Valhalla's truck profile."""

import math
from dataclasses import dataclass
from itertools import pairwise

import numpy as np
from django.core.cache import cache

from trips.errors import TripNotRoutable

from .geometry import RouteLine, decode_polyline, haversine_miles
from .http import request

VALHALLA_URL = "https://valhalla1.openstreetmap.de/route"
OSRM_URL = "https://router.project-osrm.org/route/v1/driving"
MAX_REQUEST_MI = 870  # the public Valhalla server refuses more than 1,500 km per request
LEG_MI = 800  # longer trips are cut into legs of about this length

NOT_ROUTABLE = "No truck route was found between these places. Try a nearby city."
ROUTE_COUNT = 3
TRACTOR_TRAILER_LB = 35_000  # typical empty weight, added to the load for bridge limits
LB_PER_TONNE = 2204.62

# What makes an option worth showing next to the others.
MAX_OVERLAP = 0.7  # share of road in common with another option
MAX_SLOWDOWN = 1.4  # time compared with the fastest route
MAX_BACKTRACK = 0.02  # share of the road driven twice
SAME_ROUTE = 0.97  # overlap from which two routes are simply the same
DETOUR_OFFSETS = (0.1, -0.1, 0.2, -0.2, 0.05, -0.05)  # sideways shift, as a share of trip length


@dataclass(frozen=True)
class Stop:
    """A place the route must pass. Via points also say which way traffic should flow."""

    lat: float
    lon: float
    heading: float | None = None


def find_routes(origin: dict, destination: dict, load_lb: int) -> list[RouteLine]:
    """Return up to three distinct routes, fastest first."""
    start, end = (origin["lat"], origin["lon"]), (destination["lat"], destination["lon"])
    key = f"routes:{start}:{end}:{load_lb}".replace(" ", "")
    routes = cache.get(key)
    if routes is None:
        routes = _search(start, end, load_lb)
        cache.set(key, routes, 24 * 3600)
    return routes


def _search(start, end, load_lb) -> list[RouteLine]:
    start, end = Stop(*start), Stop(*end)
    candidates = _truck_routes([start, end], load_lb)

    # Valhalla often finds only one or two alternatives. Look for more by pushing the
    # route through points left or right of the fastest one.
    for offset in DETOUR_OFFSETS:
        if len(_good_options(candidates)) >= ROUTE_COUNT:
            break
        try:
            candidates += _truck_routes([start, *_sideways_stops(candidates[0], offset), end], load_lb)
        except TripNotRoutable:
            continue  # a point fell in a lake or across a border, try the next one

    routes = _good_options(candidates)
    _fill_with_least_flawed(routes, candidates)
    return sorted(routes[:ROUTE_COUNT], key=lambda route: route.duration_s)


def _good_options(candidates: list[RouteLine]) -> list[RouteLine]:
    options = candidates[:1]
    for route in candidates[1:]:
        if (
            route.duration_s <= options[0].duration_s * MAX_SLOWDOWN
            and backtrack(route) <= MAX_BACKTRACK
            and _max_overlap(route, options) <= MAX_OVERLAP
        ):
            options.append(route)
    return options


def _fill_with_least_flawed(routes: list[RouteLine], candidates: list[RouteLine]) -> None:
    """Short trips may not have three good options. Add the best of the rest."""
    while len(routes) < ROUTE_COUNT:
        rest = [c for c in candidates if _max_overlap(c, routes) < SAME_ROUTE]
        if not rest:
            return
        slowdown = {id(c): c.duration_s / routes[0].duration_s - 1 for c in rest}
        routes.append(min(rest, key=lambda c: _max_overlap(c, routes) + slowdown[id(c)] + 3 * backtrack(c)))


def _max_overlap(route: RouteLine, others: list[RouteLine]) -> float:
    return max(overlap(route, other) for other in others)


def overlap(route: RouteLine, other: RouteLine, within_mi: float = 0.5) -> float:
    """Share of `route` that runs on (or right next to) `other`."""
    lats, lons = route.position_at(np.linspace(0, route.distance_mi, 80))
    other_lats, other_lons = other.samples
    distances = haversine_miles(lats[:, None], lons[:, None], other_lats, other_lons)
    return float((distances.min(axis=1) <= within_mi).mean())


def backtrack(route: RouteLine, min_gap_mi: float = 5) -> float:
    """Share of the route that returns to a spot it passed at least `min_gap_mi` earlier."""
    lats, lons = route.samples
    miles = np.linspace(0, route.distance_mi, len(lats))
    _, cell = np.unique(np.column_stack([lats, lons]).round(2), axis=0, return_inverse=True)
    first, last = np.full(cell.max() + 1, np.inf), np.zeros(cell.max() + 1)
    np.minimum.at(first, cell, miles)
    np.maximum.at(last, cell, miles)
    return float(((last - first)[cell] >= min_gap_mi).mean())


def _sideways_stops(route: RouteLine, offset: float) -> list[Stop]:
    """Two points beside the route, square to the trip's direction, for a parallel corridor.

    A single point would give a spike: out to the point and straight back to the same highway.
    """
    north = float(route.lats[-1] - route.lats[0])
    east = float(route.lons[-1] - route.lons[0]) * math.cos(math.radians(float(route.lats.mean())))
    stops = []
    for share in (0.35, 0.65):
        lat, lon = map(float, route.position_at(route.distance_mi * share))
        squash = math.cos(math.radians(lat))
        stops.append(Stop(lat + east * offset, lon - north * offset / squash, _heading(north, east)))
    return stops


def _heading(north: float, east: float) -> float:
    return round(math.degrees(math.atan2(east, north)) % 360, 1)


def _truck_routes(stops: list[Stop], load_lb: int) -> list[RouteLine]:
    """Truck routes through the stops. Trips too long for one request are driven leg by leg."""
    if _path_miles(stops) <= MAX_REQUEST_MI:
        return _request_valhalla(stops, load_lb)
    stops = _add_highway_stops(stops)
    legs = [_request_valhalla([a, b], load_lb, alternates=False)[0] for a, b in pairwise(stops)]
    return [_join(legs)]


def _path_miles(stops: list[Stop]) -> float:
    return float(sum(haversine_miles(a.lat, a.lon, b.lat, b.lon) for a, b in pairwise(stops)))


def _add_highway_stops(stops: list[Stop]) -> list[Stop]:
    """Break up gaps longer than one request with points on the main highway between them.

    OSRM has no distance limit but no truck profile either, so it only supplies the points.
    """
    result = [stops[0]]
    for start, end in pairwise(stops):
        if _path_miles([start, end]) > MAX_REQUEST_MI:
            url = f"{OSRM_URL}/{start.lon},{start.lat};{end.lon},{end.lat}"
            response = request("routing", "GET", url, params={"overview": "full", "geometries": "polyline6"})
            if response.status_code != 200:
                raise TripNotRoutable(NOT_ROUTABLE)
            lats, lons = decode_polyline(response.json()["routes"][0]["geometry"])
            highway = RouteLine(lats, lons, np.zeros(len(lats)))
            cuts = np.linspace(0, highway.distance_mi, math.ceil(highway.distance_mi / LEG_MI) + 1)[1:-1]
            result += [_stop_on(highway, mile) for mile in cuts]
        result.append(end)
    return result


def _stop_on(highway: RouteLine, mile: float) -> Stop:
    lat, lon = map(float, highway.position_at(mile))
    next_lat, next_lon = map(float, highway.position_at(mile + 0.1))
    return Stop(lat, lon, _heading(next_lat - lat, (next_lon - lon) * math.cos(math.radians(lat))))


def _join(legs: list[RouteLine]) -> RouteLine:
    starts = np.cumsum([0, *(leg.duration_s for leg in legs)])
    return RouteLine(
        np.concatenate([leg.lats for leg in legs]),
        np.concatenate([leg.lons for leg in legs]),
        np.concatenate([leg.seconds + start for leg, start in zip(legs, starts)]),
    )


def _request_valhalla(stops: list[Stop], load_lb: int, alternates: bool = True) -> list[RouteLine]:
    body = {
        "locations": [_location(stop) for stop in stops],
        "costing": "truck",
        "costing_options": {"truck": {"weight": round((load_lb + TRACTOR_TRAILER_LB) / LB_PER_TONNE, 1)}},
        "units": "miles",
        "directions_type": "maneuvers",
    }
    if alternates and len(stops) == 2:  # Valhalla has no alternatives through a via point
        body["alternates"] = ROUTE_COUNT - 1
    response = request("routing", "POST", VALHALLA_URL, json=body)
    if response.status_code != 200:
        raise TripNotRoutable(NOT_ROUTABLE)
    data = response.json()
    return [parse_trip(data["trip"]), *(parse_trip(alt["trip"]) for alt in data.get("alternates", []))]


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


def parse_trip(trip: dict) -> RouteLine:
    """Build a RouteLine, spreading each maneuver's time over the miles it covers."""
    lats, lons, seconds, elapsed = [], [], [], 0.0
    for leg in trip["legs"]:
        leg_lats, leg_lons = decode_polyline(leg["shape"])
        indexes, times = [0], [elapsed]
        for maneuver in leg["maneuvers"]:
            elapsed += maneuver["time"]
            if maneuver["end_shape_index"] > indexes[-1]:
                indexes.append(maneuver["end_shape_index"])
                times.append(elapsed)
            else:
                times[-1] = elapsed
        miles = RouteLine(leg_lats, leg_lons, np.zeros(len(leg_lats))).miles
        lats.append(leg_lats)
        lons.append(leg_lons)
        seconds.append(np.interp(miles, miles[indexes], times))
    return RouteLine(np.concatenate(lats), np.concatenate(lons), np.concatenate(seconds))
