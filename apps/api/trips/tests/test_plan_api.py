from datetime import UTC, datetime, timedelta
from unittest.mock import patch

from django.test import SimpleTestCase
from django.utils import timezone

from trips.services import plan_trip
from trips.services.checkpoints import checkpoint_miles

from .factories import constant_forecast, straight_route


class PlanApiTests(SimpleTestCase):
    def plan(self, wind_at, load_lb=42_000, interval_mi=25):
        """Plan a trip with made-up routes and wind given by wind_at(lat, lon)."""
        departure = (timezone.now() + timedelta(hours=2)).replace(minute=30, second=0, microsecond=0)
        midnight = int(datetime(departure.year, departure.month, departure.day, tzinfo=UTC).timestamp())

        def fake_fetch(points, start, end):
            return {point: constant_forecast(midnight, wind_at(*point)) for point in points}

        routes = [straight_route(), straight_route(0.9, 11), straight_route(-0.9, 12)]
        with (
            patch.object(plan_trip, "find_routes", return_value=routes),
            patch.object(plan_trip, "fetch_forecasts", side_effect=fake_fetch),
        ):
            response = self.client.post(
                "/api/plan",
                {
                    "origin": {"lat": 41, "lon": -88},
                    "destination": {"lat": 41, "lon": -96},
                    "departure": departure.isoformat(),
                    "load_lb": load_lb,
                    "interval_mi": interval_mi,
                },
                content_type="application/json",
            )

        self.assertEqual(response.status_code, 200, response.content)

        return departure, response.json()

    def test_checkpoints_follow_the_interval_and_carry_the_arrival_time(self):
        for interval in (10, 25, 50):
            departure, plan = self.plan(lambda lat, lon: 10, interval_mi=interval)
            route = plan["routes"][0]
            checkpoints = route["checkpoints"]

            self.assertEqual([c["mile"] for c in checkpoints[:3]], [0, interval, 2 * interval])
            self.assertEqual(checkpoints[-1]["mile"], route["summary"]["distance_mi"])
            self.assertEqual(datetime.fromisoformat(checkpoints[0]["eta"]), departure)
            last_eta = datetime.fromisoformat(checkpoints[-1]["eta"])

            self.assertAlmostEqual((last_eta - departure).total_seconds(), 36_000, delta=1)

    def test_no_checkpoint_right_before_the_destination(self):
        self.assertEqual(checkpoint_miles(50.4, 25).tolist(), [0, 25, 50.4])
        self.assertEqual(checkpoint_miles(60, 25).tolist(), [0, 25, 50, 60])

    def test_each_checkpoint_covers_the_road_halfway_to_its_neighbors(self):
        _, plan = self.plan(lambda lat, lon: 10, interval_mi=50)
        covers = [checkpoint["covers_mi"] for checkpoint in plan["routes"][0]["checkpoints"]]

        self.assertEqual(covers[:3], [25, 50, 50])

    def test_miles_by_risk_add_up_to_the_route(self):
        _, plan = self.plan(lambda lat, lon: 40 if lon < -92 else 10)
        for route in plan["routes"]:
            summary = route["summary"]

            self.assertAlmostEqual(sum(summary["miles_by_risk"].values()), summary["distance_mi"], delta=0.3)
            self.assertGreater(summary["miles_by_risk"]["SEVERE"], 0)  # 40 mph with 42,000 lb

    def test_recommends_the_slower_route_around_a_storm(self):
        _, plan = self.plan(lambda lat, lon: 40 if lat > 40.5 and -93 < lon < -91 else 10)

        self.assertEqual(plan["recommendation"]["route_id"], "C")

    def test_a_detour_is_not_preferred_just_because_it_is_longer(self):
        # Every route meets the same short stretch of moderate wind at the origin.
        _, plan = self.plan(lambda lat, lon: 30 if lon > -88.1 else 10)

        self.assertEqual(plan["recommendation"]["route_id"], "A")

    def test_heatmap_covers_every_hour_from_0_to_48(self):
        _, plan = self.plan(lambda lat, lon: 30)
        heatmap = plan["heatmap"]
        for layer in heatmap["layers"].values():
            self.assertEqual(len(layer), len(heatmap["points"]))
            self.assertTrue(all(len(hours) == 49 for hours in layer))
        self.assertEqual(heatmap["layers"]["risk"][0][0], 1.5)

    def test_rejects_bad_input(self):
        response = self.client.post(
            "/api/plan",
            {
                "origin": {"lat": 41, "lon": -88},
                "destination": {"lat": 41, "lon": -88},
                "departure": "2020-01-01T00:00:00Z",
                "load_lb": -1,
                "interval_mi": 30,
            },
            content_type="application/json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(set(response.json()), {"departure", "load_lb", "interval_mi"})
