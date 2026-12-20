"""Made-up routes and forecasts shared by the tests."""

import numpy as np

from trips.domain.forecast import Forecast
from trips.domain.route_line import RouteLine


def straight_route(lat_shift=0.0, hours=10.0) -> RouteLine:
    """A west-bound line along latitude 41, bowed north or south in the middle."""
    along = np.linspace(0, 1, 200)

    return RouteLine(
        lats=41 + lat_shift * np.sin(along * np.pi),
        lons=-88 - 8 * along,
        seconds=along * hours * 3600,
    )


def constant_forecast(start: int, wind=10.0, hours=120) -> Forecast:
    return Forecast(
        start=start,
        wind_mph=np.full(hours, wind),
        gust_mph=np.full(hours, wind),
        rain_in_hr=np.zeros(hours),
        snow_in_hr=np.zeros(hours),
    )
