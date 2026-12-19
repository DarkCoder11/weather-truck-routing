"""Distances and positions along a route line."""

from dataclasses import dataclass, field
from functools import cached_property

import numpy as np

EARTH_RADIUS_MI = 3958.8


def haversine_miles(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(np.radians, (lat1, lon1, lat2, lon2))
    a = np.sin((lat2 - lat1) / 2) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin((lon2 - lon1) / 2) ** 2
    return 2 * EARTH_RADIUS_MI * np.arcsin(np.sqrt(a))


@dataclass
class RouteLine:
    """A route as points with the driven miles and seconds at each of them."""

    lats: np.ndarray
    lons: np.ndarray
    seconds: np.ndarray
    miles: np.ndarray = field(init=False)

    def __post_init__(self):
        steps = haversine_miles(self.lats[:-1], self.lons[:-1], self.lats[1:], self.lons[1:])
        self.miles = np.concatenate([[0.0], np.cumsum(steps)])

    @property
    def distance_mi(self) -> float:
        return float(self.miles[-1])

    @property
    def duration_s(self) -> float:
        return float(self.seconds[-1])

    def position_at(self, mile):
        return np.interp(mile, self.miles, self.lats), np.interp(mile, self.miles, self.lons)

    def seconds_at(self, mile):
        return np.interp(mile, self.miles, self.seconds)

    @cached_property
    def samples(self) -> tuple[np.ndarray, np.ndarray]:
        """Evenly spaced positions, at most half a mile apart, for distance checks."""
        return self.position_at(np.linspace(0, self.distance_mi, int(self.distance_mi * 2) + 2))

    def path_between(self, start_mi: float, end_mi: float) -> list[list[float]]:
        """The line from one mile to another as simplified [lon, lat] pairs."""
        inside = (self.miles > start_mi) & (self.miles < end_mi)
        lat1, lon1 = self.position_at(start_mi)
        lat2, lon2 = self.position_at(end_mi)
        lons = np.concatenate([[lon1], self.lons[inside], [lon2]])
        lats = np.concatenate([[lat1], self.lats[inside], [lat2]])
        return simplify(np.column_stack([lons, lats])).round(5).tolist()


def simplify(points: np.ndarray, tolerance_deg: float = 0.0002) -> np.ndarray:
    """Douglas-Peucker: drop points closer than about 20 m to the simplified line."""
    keep = np.zeros(len(points), dtype=bool)
    keep[[0, -1]] = True
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        if last - first < 2:
            continue
        start, middle = points[first], points[first + 1 : last]
        chord = points[last] - start
        length_sq = chord @ chord
        along = np.clip((middle - start) @ chord / length_sq, 0, 1) if length_sq else np.zeros(len(middle))
        offsets = np.linalg.norm(middle - (start + along[:, None] * chord), axis=1)
        farthest = int(offsets.argmax())
        if offsets[farthest] > tolerance_deg:
            split = first + 1 + farthest
            keep[split] = True
            stack += [(first, split), (split, last)]
    return points[keep]


def decode_polyline(encoded: str, precision: int = 6) -> tuple[np.ndarray, np.ndarray]:
    """Decode a Google-style encoded polyline into latitude and longitude arrays."""
    deltas, value, shift = [], 0, 0
    for char in encoded:
        chunk = ord(char) - 63
        value |= (chunk & 0x1F) << shift
        shift += 5
        if chunk < 0x20:
            deltas.append(~(value >> 1) if value & 1 else value >> 1)
            value = shift = 0
    coords = np.cumsum(np.array(deltas, dtype=np.int64).reshape(-1, 2), axis=0) / 10**precision
    return coords[:, 0], coords[:, 1]
