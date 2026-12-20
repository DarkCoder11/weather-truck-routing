"""The assessment's risk table and load rules. Every threshold lives here."""

from enum import IntEnum

import numpy as np


class Risk(IntEnum):
    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4


# Lower bounds of Moderate, High, Severe and No Travel.
WIND_MPH = (25, 35, 45, 55)
RAIN_IN_HR = (0.10, 0.25, 0.50, 1.00)
SNOW_IN_HR = (0.5, 1.0, 2.0, 3.0)

NO_TRAVEL_LOAD_LB = 30_000  # heavier than this, 45-54 mph wind is No Travel
SEVERE_LOAD_LB = 40_000  # heavier than this, 35-44 mph wind is Severe


def wind_risk(mph: float, load_lb: int) -> Risk:
    level = _level(mph, WIND_MPH)

    if level == Risk.SEVERE and load_lb > NO_TRAVEL_LOAD_LB:
        return Risk.NO_TRAVEL

    if level == Risk.HIGH and load_lb > SEVERE_LOAD_LB:
        return Risk.SEVERE

    return level


def rain_risk(in_per_hour: float) -> Risk:
    return _precipitation_level(in_per_hour, RAIN_IN_HR)


def snow_risk(in_per_hour: float) -> Risk:
    return _precipitation_level(in_per_hour, SNOW_IN_HR)


def classify_weather(weather: dict, load_lb: int) -> dict:
    """Judge the weather at one place. The worst hazard sets the level."""
    weather = {name: float(value) for name, value in weather.items()}
    hazards = {
        "wind": wind_risk(weather["wind_mph"], load_lb),
        "rain": rain_risk(weather["rain_in_hr"]),
        "snow": snow_risk(weather["snow_in_hr"]),
    }
    worst = max(hazards.values())
    causes = [name for name, level in hazards.items() if level == worst and worst > Risk.LOW]

    return {"weather": weather, "risk": worst.name, "causes": causes}


def _level(value: float, bounds: tuple) -> Risk:
    """A value on a shared boundary (rain of exactly 0.25) takes the higher level."""
    return Risk(sum(value >= bound for bound in bounds))


def _precipitation_level(value: float, bounds: tuple) -> Risk:
    # The table says rain >1.00 and snow >3.0 for No Travel, so the bound itself is Severe.
    return Risk.SEVERE if value == bounds[-1] else _level(value, bounds)


def legend(load_lb: int) -> dict[str, list[float | None]]:
    """Where each level starts for this load, or None if it never occurs."""

    def starts(classify, bounds):
        return [next((v for v in (0, *bounds) if classify(v) == level), None) for level in Risk]

    return {
        "wind": starts(lambda mph: wind_risk(mph, load_lb), WIND_MPH),
        "rain": [0, *RAIN_IN_HR],
        "snow": [0, *SNOW_IN_HR],
    }


def severity(wind, rain, snow, load_lb: int) -> dict[str, np.ndarray]:
    """Continuous 0-4 version of the same rules, so the heatmap can blend between levels.

    2.0 is the start of High, 2.5 is halfway to Severe, and so on.
    """
    by_hazard = {
        "wind": _wind_severity(wind, load_lb),
        "rain": np.interp(rain, (0, *RAIN_IN_HR), list(Risk)),
        "snow": np.interp(snow, (0, *SNOW_IN_HR), list(Risk)),
    }
    worst = np.maximum.reduce(list(by_hazard.values()))

    return {"risk": worst, **by_hazard}


def _wind_severity(mph, load_lb: int) -> np.ndarray:
    severity = np.interp(mph, (0, *WIND_MPH), list(Risk))
    is_high = (severity >= Risk.HIGH) & (severity < Risk.SEVERE)
    is_severe_or_worse = severity >= Risk.SEVERE

    if load_lb > SEVERE_LOAD_LB:
        severity = np.where(is_high, severity + 1, severity)

    if load_lb > NO_TRAVEL_LOAD_LB:
        severity = np.where(is_severe_or_worse, float(Risk.NO_TRAVEL), severity)

    return severity
