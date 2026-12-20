"""Hourly weather at one point, and how to read it at any moment."""

from dataclasses import dataclass

import numpy as np

Point = tuple[float, float]


@dataclass
class Forecast:
    """Hourly weather at one point, starting at `start` (unix seconds)."""

    start: int
    wind_mph: np.ndarray
    gust_mph: np.ndarray
    rain_in_hr: np.ndarray
    snow_in_hr: np.ndarray

    def at(self, timestamps) -> dict[str, np.ndarray]:
        """Weather at the given unix times, rounded to the precision shown to the driver."""
        hours = (np.asarray(timestamps) - self.start) / 3600

        # Wind is a reading on the hour, so blend between readings. Rain and snow are
        # totals for the hour before the timestamp, so 14:20 belongs to the 15:00 value.
        reading_hours = np.arange(len(self.wind_mph))
        total_index = np.ceil(hours).astype(int)

        return {
            "wind_mph": np.interp(hours, reading_hours, self.wind_mph).round(1),
            "gust_mph": np.interp(hours, reading_hours, self.gust_mph).round(1),
            "rain_in_hr": self.rain_in_hr[total_index].round(2),
            "snow_in_hr": self.snow_in_hr[total_index].round(2),
        }


def snap(lat: float, lon: float) -> Point:
    """Round to 0.05 degrees (about 3 miles, the forecast's own detail) so routes share points."""
    return round(round(lat * 20) / 20, 2), round(round(lon * 20) / 20, 2)
