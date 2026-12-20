from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import numpy as np
from django.core.cache import cache
from django.test import SimpleTestCase
from django.utils import timezone

from trips.errors import RateLimited, TripNotRoutable, UpstreamUnavailable
from trips.services import planner, routing, weather
from trips.services.geometry import RouteLine, decode_polyline
from trips.services.weather import Forecast


def straight_route(lat_shift=0.0, hours=10.0):
    """A west-bound line along latitude 41, bowed north or south in the middle."""
    along = np.linspace(0, 1, 200)
    return RouteLine(41 + lat_shift * np.sin(along * np.pi), -88 - 8 * along, along * hours * 3600)


def forecast(start, wind=10.0, rain=0.0, hours=120):
    return Forecast(start, np.full(hours, wind), np.full(hours, wind), np.full(hours, rain), np.zeros(hours))


class ForecastTests(SimpleTestCase):
    def test_blends_wind_and_uses_the_hourly_total_that_contains_the_time(self):
        hourly = Forecast(0, np.array([10.0, 20, 30]), np.zeros(3), np.array([0.0, 0.1, 0.5]), np.zeros(3))
        self.assertEqual(hourly.at(1800)["wind_mph"], 15)
        self.assertEqual(hourly.at(3600)["rain_in_hr"], 0.1)
        self.assertEqual(hourly.at(3601)["rain_in_hr"], 0.5)

    def test_missing_values_are_an_error_not_calm_weather(self):
        hourly = {name: [0.0, None] for name in weather.VARIABLES} | {"time": [0, 3600]}
        with self.assertRaises(UpstreamUnavailable):
            weather._parse(hourly)

    def test_waits_out_the_minute_limit_but_not_the_daily_one(self):
        minute = RateLimited("busy", "Minutely API request limit exceeded.")
        daily = RateLimited("busy", "Daily API request limit exceeded.")
        with patch.object(weather.time, "sleep"), patch.object(weather, "request") as request:
            request.side_effect = [minute, "answer"]
            self.assertEqual(weather._request_patiently({}), "answer")
            request.side_effect = [daily]
            with self.assertRaises(RateLimited):
                weather._request_patiently({})


class RoutingTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def test_decodes_polylines(self):
        lats, lons = decode_polyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@", precision=5)
        self.assertEqual(lats.tolist(), [38.5, 40.7, 43.252])
        self.assertEqual(lons.tolist(), [-120.2, -120.95, -126.453])

    def test_time_follows_each_maneuver_instead_of_an_average_speed(self):
        shape = "_p~iF~ps|U_ulLnnqC_mqNvxq`@"
        maneuvers = [
            {"time": 100, "begin_shape_index": 0, "end_shape_index": 1},
            {"time": 900, "begin_shape_index": 1, "end_shape_index": 2},
            {"time": 0, "begin_shape_index": 2, "end_shape_index": 2},
        ]
        route = routing.parse_trip({"legs": [{"shape": shape, "maneuvers": maneuvers}]})
        self.assertEqual(route.seconds.tolist(), [0, 100, 1000])

    def find(self, *answers):
        with patch.object(routing, "_truck_routes", side_effect=answers):
            routes = routing.find_routes({"lat": 41, "lon": -88}, {"lat": 41, "lon": -96}, 40_000)
        return [route.duration_s / 3600 for route in routes]

    def test_fills_up_to_three_routes_with_detours_and_drops_duplicates(self):
        hours = self.find(
            [straight_route(), straight_route(0.001)],  # second one is the same road
            TripNotRoutable("in a lake"),
            [straight_route(0.8, hours=11)],
            [straight_route(1.5, hours=30)],  # far too slow
            [straight_route(-0.8, hours=10.5)],
        )
        self.assertEqual(hours, [10, 10.5, 11])

    def test_falls_back_to_the_least_flawed_option_rather_than_two_routes(self):
        hours = self.find(
            [straight_route(), straight_route(0.8, hours=11)],
            [straight_route(-0.8, hours=15)],  # 50% slower
            [straight_route(1.5, hours=30)],  # 200% slower
            *[TripNotRoutable("in a lake")] * 4,
        )
        self.assertEqual(hours, [10, 11, 15])

    def test_backtracking_is_measured(self):
        out_and_back = np.concatenate([np.linspace(-88, -90, 100), np.linspace(-90, -88, 100)])
        route = RouteLine(np.full(200, 41.0), out_and_back, np.linspace(0, 36_000, 200))
        self.assertGreater(routing.backtrack(route), 0.8)
        self.assertEqual(routing.backtrack(straight_route()), 0)

    def test_long_trips_are_joined_from_legs_without_losing_time(self):
        east_coast, west_coast = routing.Stop(40.7, -74.0), routing.Stop(34.05, -118.24)
        halfway = routing.Stop(39, -96, heading=270)

        def leg(stops, load_lb, alternates):
            a, b = stops
            return [RouteLine(np.array([a.lat, b.lat]), np.array([a.lon, b.lon]), np.array([0, 36_000]))]

        with (
            patch.object(routing, "_add_highway_stops", return_value=[east_coast, halfway, west_coast]),
            patch.object(routing, "_request_valhalla", side_effect=leg),
        ):
            (route,) = routing._truck_routes([east_coast, west_coast], 40_000)
        self.assertEqual(route.duration_s, 72_000)
        self.assertEqual(float(route.lons[-1]), -118.24)


class PlanTests(SimpleTestCase):
    def plan(self, wind_at, load_lb=42_000, interval_mi=25):
        """Plan a trip with made-up routes and wind given by wind_at(lat, lon)."""
        departure = (timezone.now() + timedelta(hours=2)).replace(minute=30, second=0, microsecond=0)
        midnight = int(datetime(departure.year, departure.month, departure.day, tzinfo=UTC).timestamp())

        def fake_fetch(points, start, end):
            return {point: forecast(midnight, wind_at(*point)) for point in points}

        routes = [straight_route(), straight_route(0.9, 11), straight_route(-0.9, 12)]
        with (
            patch.object(planner, "find_routes", return_value=routes),
            patch.object(planner, "fetch_forecasts", side_effect=fake_fetch),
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
        self.assertEqual(planner.checkpoint_miles(50.4, 25).tolist(), [0, 25, 50.4])
        self.assertEqual(planner.checkpoint_miles(60, 25).tolist(), [0, 25, 50, 60])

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
