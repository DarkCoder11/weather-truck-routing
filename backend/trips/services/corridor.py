"""Chooses the extra weather points that fill the corridor heatmap around the routes."""

import numpy as np

from .geometry import RouteLine, haversine_miles
from .weather import Point, snap

SPACINGS_DEG = (0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.75, 1.0, 1.5)
MAX_POINTS = 110  # leaves most of the per-minute weather quota to the checkpoints
MILES_PER_DEGREE = 69.0


def corridor_radius_mi(routes: list[RouteLine]) -> float:
    """How far the heatmap reaches from the road: 5% of the trip, from 15 to 60 miles."""
    return float(np.clip(max(route.distance_mi for route in routes) * 0.05, 15, 60))


def corridor_points(routes: list[RouteLine], known: set[Point]) -> list[Point]:
    """The finest affordable grid near the routes, skipping spots that `known` points cover."""
    radius_mi = corridor_radius_mi(routes)
    lats, lons = (np.concatenate(axis) for axis in zip(*(route.samples for route in routes)))
    step = max(1, len(lats) // 1500)
    lats, lons = lats[::step], lons[::step]
    known_lats, known_lons = np.array(sorted(known)).T
    for spacing in SPACINGS_DEG:
        grid_lats, grid_lons = _grid(lats, lons, spacing, radius_mi)
        near_route = _nearest_miles(grid_lats, grid_lons, lats, lons) <= radius_mi
        uncovered = (
            _nearest_miles(grid_lats, grid_lons, known_lats, known_lons) > spacing * MILES_PER_DEGREE / 2
        )
        chosen = near_route & uncovered
        if chosen.sum() <= MAX_POINTS:
            break
    return sorted({snap(lat, lon) for lat, lon in zip(grid_lats[chosen], grid_lons[chosen])})


def _grid(lats, lons, spacing: float, radius_mi: float) -> tuple[np.ndarray, np.ndarray]:
    """Points roughly `spacing` degrees of latitude apart in both directions."""
    squash = np.cos(np.radians(lats.mean()))
    margin = radius_mi / MILES_PER_DEGREE
    rows = np.arange(lats.min() - margin, lats.max() + margin + spacing, spacing)
    cols = np.arange(lons.min() - margin / squash, lons.max() + (margin + spacing) / squash, spacing / squash)
    grid_lats, grid_lons = np.meshgrid(rows, cols, indexing="ij")
    return grid_lats.ravel(), grid_lons.ravel()


def _nearest_miles(lats, lons, other_lats, other_lons) -> np.ndarray:
    """Distance from each point to the closest of the others, in chunks to limit memory."""
    nearest = np.full(len(lats), np.inf)
    for start in range(0, len(other_lats), 200):
        chunk = slice(start, start + 200)
        miles = haversine_miles(lats[:, None], lons[:, None], other_lats[chunk], other_lons[chunk])
        nearest = np.minimum(nearest, miles.min(axis=1))
    return nearest
