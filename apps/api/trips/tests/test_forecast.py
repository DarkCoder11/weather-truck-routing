import numpy as np
from django.test import SimpleTestCase

from trips.domain.forecast import Forecast


class ForecastTests(SimpleTestCase):
    def test_blends_wind_and_uses_the_hourly_total_that_contains_the_time(self):
        hourly = Forecast(0, np.array([10.0, 20, 30]), np.zeros(3), np.array([0.0, 0.1, 0.5]), np.zeros(3))

        self.assertEqual(hourly.at(1800)["wind_mph"], 15)
        self.assertEqual(hourly.at(3600)["rain_in_hr"], 0.1)
        self.assertEqual(hourly.at(3601)["rain_in_hr"], 0.5)
