from unittest.mock import patch

from django.test import SimpleTestCase

from trips.errors import RateLimited, UpstreamUnavailable
from trips.providers import open_meteo


class OpenMeteoTests(SimpleTestCase):
    def test_missing_values_are_an_error_not_calm_weather(self):
        hourly = {name: [0.0, None] for name in open_meteo.VARIABLES} | {"time": [0, 3600]}
        with self.assertRaises(UpstreamUnavailable):
            open_meteo.parse_forecast(hourly)

    def test_waits_out_the_minute_limit_but_not_the_daily_one(self):
        minute = RateLimited("busy", "Minutely API request limit exceeded.")
        daily = RateLimited("busy", "Daily API request limit exceeded.")
        with patch.object(open_meteo.time, "sleep"), patch.object(open_meteo, "request") as request:
            request.side_effect = [minute, "answer"]

            self.assertEqual(open_meteo.request_patiently({}), "answer")
            request.side_effect = [daily]
            with self.assertRaises(RateLimited):
                open_meteo.request_patiently({})

    def test_showers_count_as_rain(self):
        hourly = {name: [0.0] for name in open_meteo.VARIABLES} | {"time": [0]}
        forecast = open_meteo.parse_forecast(hourly | {"rain": [0.2], "showers": [0.1]})

        self.assertAlmostEqual(forecast.rain_in_hr[0], 0.3)
