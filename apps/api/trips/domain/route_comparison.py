"""Decides which of many candidate routes are worth showing next to each other."""

import numpy as np

from .geometry import haversine_miles
from .route_line import RouteLine

# What makes an option worth showing next to the others.
MAX_OVERLAP = 0.7  # share of road in common with another option
MAX_SLOWDOWN = 1.4  # time compared with the fastest route
MAX_BACKTRACK = 0.02  # share of the road driven twice

SAME_ROUTE = 0.97  # overlap from which two routes are simply the same
BACKTRACK_PENALTY = 3  # driving a road twice looks worse than being slow


def good_options(candidates: list[RouteLine]) -> list[RouteLine]:
    """The first candidate, plus every later one that is clearly different and not much slower."""
    options = candidates[:1]

    for route in candidates[1:]:
        is_quick = route.duration_s <= options[0].duration_s * MAX_SLOWDOWN
        if is_quick and backtrack(route) <= MAX_BACKTRACK and _max_overlap(route, options) <= MAX_OVERLAP:
            options.append(route)

    return options


def add_least_flawed(options: list[RouteLine], candidates: list[RouteLine], count: int) -> list[RouteLine]:
    """Fill up to `count` with the best of the rest. Short trips may have few good options."""
    options = options[:count]

    def flaws(route: RouteLine) -> float:
        slowdown = route.duration_s / options[0].duration_s - 1

        return _max_overlap(route, options) + slowdown + BACKTRACK_PENALTY * backtrack(route)

    while len(options) < count:
        rest = [route for route in candidates if _max_overlap(route, options) < SAME_ROUTE]
        if not rest:
            break

        options.append(min(rest, key=flaws))

    return options


def overlap(route: RouteLine, other: RouteLine, within_mi: float = 0.5) -> float:
    """Share of `route` that runs on (or right next to) `other`."""
    lats, lons = route.position_at(np.linspace(0, route.distance_mi, 80))
    other_lats, other_lons = other.samples

    distances = haversine_miles(lats[:, None], lons[:, None], other_lats, other_lons)
    is_shared = distances.min(axis=1) <= within_mi

    return float(is_shared.mean())


def backtrack(route: RouteLine, min_gap_mi: float = 5) -> float:
    """Share of the route that returns to a spot it passed at least `min_gap_mi` earlier."""
    lats, lons = route.samples
    miles = np.linspace(0, route.distance_mi, len(lats))

    # Put every sample in a cell of 0.01 degrees, then note the first and last visit to each.
    _, cell = np.unique(np.column_stack([lats, lons]).round(2), axis=0, return_inverse=True)
    first_visit = np.full(cell.max() + 1, np.inf)
    last_visit = np.zeros(cell.max() + 1)
    np.minimum.at(first_visit, cell, miles)
    np.maximum.at(last_visit, cell, miles)

    is_revisited = (last_visit - first_visit)[cell] >= min_gap_mi

    return float(is_revisited.mean())


def _max_overlap(route: RouteLine, others: list[RouteLine]) -> float:
    return max(overlap(route, other) for other in others)
