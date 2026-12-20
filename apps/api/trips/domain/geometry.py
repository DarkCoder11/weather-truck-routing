"""Plain geometry on latitude and longitude, with no knowledge of routes."""

import math

import numpy as np

EARTH_RADIUS_MI = 3958.8
MILES_PER_DEGREE = 69.0


def haversine_miles(lat1, lon1, lat2, lon2):
    """Distance over the ground. Accepts numbers or arrays."""
    lat1, lon1, lat2, lon2 = map(np.radians, (lat1, lon1, lat2, lon2))

    half_lat = np.sin((lat2 - lat1) / 2) ** 2
    half_lon = np.sin((lon2 - lon1) / 2) ** 2
    a = half_lat + np.cos(lat1) * np.cos(lat2) * half_lon

    return 2 * EARTH_RADIUS_MI * np.arcsin(np.sqrt(a))


def heading_degrees(north: float, east: float) -> float:
    """Compass direction of a step: 0 is north, 90 is east."""
    return round(math.degrees(math.atan2(east, north)) % 360, 1)


def longitude_squash(lat: float) -> float:
    """How much shorter a degree of longitude is than a degree of latitude."""
    return math.cos(math.radians(lat))


def simplify(points: np.ndarray, tolerance_deg: float = 0.0002) -> np.ndarray:
    """Douglas-Peucker: drop points closer than about 20 m to the simplified line."""
    keep = np.zeros(len(points), dtype=bool)
    keep[[0, -1]] = True
    stack = [(0, len(points) - 1)]

    while stack:
        first, last = stack.pop()
        if last - first < 2:
            continue

        offsets = _distances_to_chord(points[first + 1 : last], points[first], points[last])
        farthest = int(offsets.argmax())

        if offsets[farthest] > tolerance_deg:
            split = first + 1 + farthest
            keep[split] = True
            stack += [(first, split), (split, last)]

    return points[keep]


def _distances_to_chord(points: np.ndarray, start: np.ndarray, end: np.ndarray) -> np.ndarray:
    chord = end - start
    length_sq = chord @ chord
    if not length_sq:
        return np.linalg.norm(points - start, axis=1)

    along = np.clip((points - start) @ chord / length_sq, 0, 1)
    closest = start + along[:, None] * chord

    return np.linalg.norm(points - closest, axis=1)


def decode_polyline(encoded: str, precision: int = 6) -> tuple[np.ndarray, np.ndarray]:
    """Decode a Google-style encoded polyline into latitude and longitude arrays."""
    deltas = []
    value = shift = 0

    for char in encoded:
        chunk = ord(char) - 63
        value |= (chunk & 0x1F) << shift
        shift += 5

        is_last_chunk = chunk < 0x20
        if is_last_chunk:
            deltas.append(~(value >> 1) if value & 1 else value >> 1)
            value = shift = 0

    steps = np.array(deltas, dtype=np.int64).reshape(-1, 2)
    coords = np.cumsum(steps, axis=0) / 10**precision

    return coords[:, 0], coords[:, 1]
