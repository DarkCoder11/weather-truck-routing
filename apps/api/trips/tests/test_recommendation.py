from django.test import SimpleTestCase

from trips.domain.recommendation import recommend


def route(route_id, hours=10.0, average=0.0, **miles):
    miles_by_risk = {"LOW": 500.0, "MODERATE": 0.0, "HIGH": 0.0, "SEVERE": 0.0, "NO_TRAVEL": 0.0} | miles
    worst = [name for name, value in miles_by_risk.items() if value][-1]

    return {
        "id": route_id,
        "summary": {
            "miles_by_risk": miles_by_risk,
            "average_risk": average,
            "duration_s": hours * 3600,
            "max_risk": worst,
        },
    }


class RecommendTests(SimpleTestCase):
    def test_fewest_severe_miles_beats_everything_below_it(self):
        result = recommend([route("A", 8, SEVERE=30.0), route("B", 12, 1.4, HIGH=200.0)])

        self.assertEqual(result["route_id"], "B")
        self.assertIn("fewer Severe miles than Route A, 0 against 30", result["reason"])
        self.assertIn("4 h 0 min longer than Route A", result["reason"])

    def test_then_high_miles_then_average_risk_then_time(self):
        self.assertEqual(recommend([route("A", 8, HIGH=20.0), route("B", 9, 0.9)])["route_id"], "B")
        self.assertEqual(recommend([route("A", 8, 0.5), route("B", 9, 0.2)])["route_id"], "B")
        self.assertEqual(recommend([route("A", 9), route("B", 8)])["route_id"], "B")

    def test_the_reason_never_calls_a_slower_route_the_fastest(self):
        result = recommend([route("A", 8, 0.3), route("B", 9, 0.1), route("C", 10, 0.1)])

        self.assertEqual(
            result["reason"],
            "Route B has lower average risk than Route A, 0.1 against 0.3. "
            "It takes 1 h 0 min longer than Route A, the fastest option.",
        )
        self.assertEqual(
            recommend([route("A", 8), route("B", 9)])["reason"],
            "Route A is the fastest and has the same weather risk as Route B.",
        )

    def test_no_travel_is_worse_than_severe(self):
        result = recommend([route("A", NO_TRAVEL=5.0), route("B", SEVERE=90.0)])

        self.assertEqual(result["ranking"], ["B", "A"])

    def test_recommends_nothing_when_every_route_is_no_travel(self):
        result = recommend([route("A", NO_TRAVEL=5.0), route("B", NO_TRAVEL=50.0)])

        self.assertIsNone(result["route_id"])
        self.assertIn("Delay", result["reason"])
