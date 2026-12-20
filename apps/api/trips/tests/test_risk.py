from django.test import SimpleTestCase

from trips.services.risk import Risk, legend, rain_risk, severity, snow_risk, wind_risk


class RiskTableTests(SimpleTestCase):
    def check(self, classify, cases):
        for value, expected in cases:
            with self.subTest(value=value):
                self.assertEqual(classify(value), expected)

    def test_wind_without_a_heavy_load(self):
        self.check(
            lambda mph: wind_risk(mph, load_lb=20_000),
            [(0, Risk.LOW), (24.9, Risk.LOW), (25, Risk.MODERATE), (34.9, Risk.MODERATE), (35, Risk.HIGH),
             (44.9, Risk.HIGH), (45, Risk.SEVERE), (54.9, Risk.SEVERE), (55, Risk.NO_TRAVEL)],
        )  # fmt: skip

    def test_rain(self):
        self.check(
            rain_risk,
            [(0, Risk.LOW), (0.09, Risk.LOW), (0.10, Risk.MODERATE), (0.25, Risk.HIGH), (0.50, Risk.SEVERE),
             (1.00, Risk.SEVERE), (1.01, Risk.NO_TRAVEL)],
        )  # fmt: skip

    def test_snow(self):
        self.check(
            snow_risk,
            [(0.49, Risk.LOW), (0.5, Risk.MODERATE), (1.0, Risk.HIGH), (2.0, Risk.SEVERE), (3.0, Risk.SEVERE),
             (3.01, Risk.NO_TRAVEL)],
        )  # fmt: skip

    def test_load_rules(self):
        cases = [
            (55, 0, Risk.NO_TRAVEL),
            (50, 30_000, Risk.SEVERE),
            (50, 30_001, Risk.NO_TRAVEL),
            (40, 40_000, Risk.HIGH),
            (40, 40_001, Risk.SEVERE),
            (30, 48_000, Risk.MODERATE),
        ]
        for mph, load_lb, expected in cases:
            with self.subTest(mph=mph, load_lb=load_lb):
                self.assertEqual(wind_risk(mph, load_lb), expected)

    def test_legend_follows_the_load_rules(self):
        self.assertEqual(legend(30_000)["wind"], [0, 25, 35, 45, 55])
        self.assertEqual(legend(35_000)["wind"], [0, 25, 35, None, 45])
        self.assertEqual(legend(42_000)["wind"], [0, 25, None, 35, 45])

    def test_heatmap_severity_agrees_with_the_levels(self):
        for load_lb in (0, 30_000, 30_001, 40_000, 40_001, 48_000):
            for mph in range(0, 80):
                with self.subTest(mph=mph, load_lb=load_lb):
                    value = severity([mph], [0], [0], load_lb)["risk"][0]
                    self.assertEqual(int(value), wind_risk(mph, load_lb))
