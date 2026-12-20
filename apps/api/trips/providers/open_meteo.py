"""Hourly forecasts from Open-Meteo, cached per point."""

import os
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta

import httpx
import numpy as np
from django.core.cache import cache

from trips.domain.forecast import Forecast, Point
from trips.errors import RateLimited, UpstreamUnavailable

from .http import request

# The free API allows 600 points a minute. A key lifts that and uses a separate host.
API_KEY = os.environ.get("OPEN_METEO_API_KEY")
OPEN_METEO_URL = f"https://{'customer-' if API_KEY else ''}api.open-meteo.com/v1/forecast"
VARIABLES = ("wind_speed_10m", "wind_gusts_10m", "rain", "showers", "snowfall")

BATCH_SIZE = 100
MAX_PARALLEL_BATCHES = 6
CACHE_SECONDS = 30 * 60

RETRY_SECONDS = 8
MAX_RETRIES = 9  # long enough for the per-minute limit to reset


def fetch_forecasts(points: set[Point], start: datetime, end: datetime) -> dict[Point, Forecast]:
    """Forecasts covering start to end (UTC) for every point, in parallel batches."""
    first_day = start.date()
    last_day = (end + timedelta(hours=1)).date()

    keys = {point: f"weather:{point[0]}:{point[1]}:{first_day}:{last_day}" for point in points}
    cached = cache.get_many(keys.values())
    forecasts = {point: cached[key] for point, key in keys.items() if key in cached}

    missing = sorted(points - forecasts.keys())
    batches = [missing[i : i + BATCH_SIZE] for i in range(0, len(missing), BATCH_SIZE)]

    with ThreadPoolExecutor(MAX_PARALLEL_BATCHES) as pool:
        for batch in pool.map(lambda batch: _fetch_batch(batch, first_day, last_day), batches):
            forecasts |= batch
            cache.set_many({keys[point]: forecast for point, forecast in batch.items()}, CACHE_SECONDS)

    return forecasts


def _fetch_batch(points: list[Point], first_day: date, last_day: date) -> dict[Point, Forecast]:
    params = {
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
    if API_KEY:
        params["apikey"] = API_KEY

    response = request_patiently(params)
    if response.status_code != 200:
        raise UpstreamUnavailable("The weather service rejected the request. Please try again.")

    # One point comes back as an object, several as a list.
    data = response.json()
    locations = data if isinstance(data, list) else [data]

    return {
        point: parse_forecast(location["hourly"]) for point, location in zip(points, locations, strict=True)
    }


def request_patiently(params: dict) -> httpx.Response:
    """Wait out the per-minute limit. Hourly and daily limits are reported straight away."""
    for _ in range(MAX_RETRIES):
        try:
            return request("weather", "GET", OPEN_METEO_URL, params=params)
        except RateLimited as limit:
            if "minute" not in limit.reason.lower():
                raise

            time.sleep(RETRY_SECONDS)

    return request("weather", "GET", OPEN_METEO_URL, params=params)


def parse_forecast(hourly: dict) -> Forecast:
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
