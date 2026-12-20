"""Hourly forecasts from Open-Meteo, cached per point."""

import os
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timedelta

import numpy as np
from django.core.cache import cache

from trips.errors import RateLimited, UpstreamUnavailable

from .http import request

# The free API allows 600 points a minute. A key lifts that and uses a separate host.
API_KEY = os.environ.get("OPEN_METEO_API_KEY")
OPEN_METEO_URL = f"https://{'customer-' if API_KEY else ''}api.open-meteo.com/v1/forecast"
VARIABLES = ("wind_speed_10m", "wind_gusts_10m", "rain", "showers", "snowfall")
BATCH_SIZE = 100
CACHE_SECONDS = 30 * 60
RETRY_SECONDS = 8
MAX_RETRIES = 9  # long enough for the per-minute limit to reset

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
        hour_index = np.arange(len(self.wind_mph))
        # Wind is a reading on the hour, so blend between readings. Rain and snow are
        # totals for the hour before the timestamp, so 14:20 belongs to the 15:00 value.
        total_index = np.ceil(hours).astype(int)
        return {
            "wind_mph": np.interp(hours, hour_index, self.wind_mph).round(1),
            "gust_mph": np.interp(hours, hour_index, self.gust_mph).round(1),
            "rain_in_hr": self.rain_in_hr[total_index].round(2),
            "snow_in_hr": self.snow_in_hr[total_index].round(2),
        }


def snap(lat: float, lon: float) -> Point:
    """Round to 0.05 degrees (about 3 miles, the forecast's own detail) so routes share points."""
    return round(round(lat * 20) / 20, 2), round(round(lon * 20) / 20, 2)


def fetch_forecasts(points: set[Point], start: datetime, end: datetime) -> dict[Point, Forecast]:
    """Forecasts covering start to end (UTC) for every point, in parallel batches."""
    first_day, last_day = start.date(), (end + timedelta(hours=1)).date()
    keys = {point: f"weather:{point[0]}:{point[1]}:{first_day}:{last_day}" for point in points}
    cached = cache.get_many(keys.values())
    forecasts = {point: cached[key] for point, key in keys.items() if key in cached}

    missing = sorted(points - forecasts.keys())
    batches = [missing[i : i + BATCH_SIZE] for i in range(0, len(missing), BATCH_SIZE)]
    with ThreadPoolExecutor(max_workers=6) as pool:
        for batch in pool.map(lambda batch: _fetch_batch(batch, first_day, last_day), batches):
            forecasts |= batch
            cache.set_many({keys[point]: forecast for point, forecast in batch.items()}, CACHE_SECONDS)
    return forecasts


def _fetch_batch(points: list[Point], first_day, last_day) -> dict[Point, Forecast]:
    response = _request_patiently(
        {
            "latitude": ",".join(str(lat) for lat, _ in points),
            "longitude": ",".join(str(lon) for _, lon in points),
            "hourly": ",".join(VARIABLES),
            "wind_speed_unit": "mph",
            "precipitation_unit": "inch",
            "timeformat": "unixtime",
            "timezone": "GMT",
            "start_date": first_day.isoformat(),
            "end_date": last_day.isoformat(),
        }
        | ({"apikey": API_KEY} if API_KEY else {})
    )
    if response.status_code != 200:
        raise UpstreamUnavailable("The weather service rejected the request. Please try again.")
    data = response.json()
    locations = data if isinstance(data, list) else [data]
    return {point: _parse(location["hourly"]) for point, location in zip(points, locations, strict=True)}


def _request_patiently(params: dict):
    """Wait out the per-minute limit. Hourly and daily limits are reported straight away."""
    for _ in range(MAX_RETRIES):
        try:
            return request("weather", "GET", OPEN_METEO_URL, params=params)
        except RateLimited as limit:
            if "minute" not in limit.reason.lower():
                raise
            time.sleep(RETRY_SECONDS)
    return request("weather", "GET", OPEN_METEO_URL, params=params)


def _parse(hourly: dict) -> Forecast:
    series = {name: np.array(hourly[name], dtype=float) for name in VARIABLES}
    # A gap must never be read as calm weather.
    if any(np.isnan(values).any() for values in series.values()):
        raise UpstreamUnavailable(
            "The forecast does not cover this whole trip yet. Try an earlier departure."
        )
    return Forecast(
        start=hourly["time"][0],
        wind_mph=series["wind_speed_10m"],
        gust_mph=series["wind_gusts_10m"],
        rain_in_hr=series["rain"] + series["showers"],
        snow_in_hr=series["snowfall"],
    )
