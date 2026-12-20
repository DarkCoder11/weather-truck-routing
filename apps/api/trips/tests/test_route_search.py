from unittest.mock import patch

import numpy as np
from django.core.cache import cache
from django.test import SimpleTestCase

from trips.domain.route_line import RouteLine
from trips.errors import TripNotRoutable
from trips.providers.valhalla import Stop
from trips.services import route_search, truck_routes

from .factories import straight_route


class RouteSearchTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def find(self, *answers):
        with patch.object(route_search, "truck_routes", side_effect=answers):
            routes = route_search.find_routes({"lat": 41, "lon": -88}, {"lat": 41, "lon": -96}, 40_000)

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

    def test_long_trips_are_joined_from_legs_without_losing_time(self):
        east_coast, west_coast = Stop(40.7, -74.0), Stop(34.05, -118.24)
        halfway = Stop(39, -96, heading=270)

        def ten_hour_leg(stops, load_lb):
            start, end = stops

            return [
                RouteLine(
                    lats=np.array([start.lat, end.lat]),
                    lons=np.array([start.lon, end.lon]),
                    seconds=np.array([0, 36_000]),
                )
            ]

        with (
            patch.object(truck_routes, "_highway_stops", return_value=[halfway]),
            patch.object(truck_routes, "request_truck_routes", side_effect=ten_hour_leg),
        ):
            (route,) = truck_routes.truck_routes([east_coast, west_coast], load_lb=40_000)

        self.assertEqual(route.duration_s, 72_000)
        self.assertEqual(float(route.lons[-1]), -118.24)
