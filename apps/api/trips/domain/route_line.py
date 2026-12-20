"""A driven route: where it goes, how far, and when."""

from dataclasses import dataclass, field
from functools import cached_property

import numpy as np

from .geometry import haversine_miles, simplify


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

    @classmethod
    def without_times(cls, lats: np.ndarray, lons: np.ndarray) -> "RouteLine":
        return cls(lats, lons, np.zeros(len(lats)))

    @classmethod
    def join(cls, legs: list["RouteLine"]) -> "RouteLine":
        """One route from legs driven one after another."""
        starts = np.cumsum([0, *(leg.duration_s for leg in legs)])

        return cls(
            lats=np.concatenate([leg.lats for leg in legs]),
            lons=np.concatenate([leg.lons for leg in legs]),
            seconds=np.concatenate([leg.seconds + start for leg, start in zip(legs, starts)]),
        )

    @property
    def distance_mi(self) -> float:
        return float(self.miles[-1])

    @property
    def duration_s(self) -> float:
        return float(self.seconds[-1])

    @cached_property
    def samples(self) -> tuple[np.ndarray, np.ndarray]:
        """Evenly spaced positions, at most half a mile apart, for distance checks."""
        count = int(self.distance_mi * 2) + 2

        return self.position_at(np.linspace(0, self.distance_mi, count))

    def position_at(self, mile):
        return np.interp(mile, self.miles, self.lats), np.interp(mile, self.miles, self.lons)

    def seconds_at(self, mile):
        return np.interp(mile, self.miles, self.seconds)

    def path_between(self, start_mi: float, end_mi: float) -> list[list[float]]:
        """The line from one mile to another as simplified [lon, lat] pairs."""
        inside = (self.miles > start_mi) & (self.miles < end_mi)
        start_lat, start_lon = self.position_at(start_mi)
        end_lat, end_lon = self.position_at(end_mi)

        lons = np.concatenate([[start_lon], self.lons[inside], [end_lon]])
        lats = np.concatenate([[start_lat], self.lats[inside], [end_lat]])

        return simplify(np.column_stack([lons, lats])).round(5).tolist()
