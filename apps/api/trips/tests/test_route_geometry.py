import numpy as np
from django.test import SimpleTestCase

from trips.domain.geometry import decode_polyline
from trips.domain.route_comparison import backtrack, good_options
from trips.domain.route_line import RouteLine
from trips.providers.valhalla import parse_trip

from .factories import straight_route


class RouteGeometryTests(SimpleTestCase):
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
        route = parse_trip({"legs": [{"shape": shape, "maneuvers": maneuvers}]})

        self.assertEqual(route.seconds.tolist(), [0, 100, 1000])

    def test_backtracking_is_measured(self):
        out_and_back = np.concatenate([np.linspace(-88, -90, 100), np.linspace(-90, -88, 100)])
        route = RouteLine(np.full(200, 41.0), out_and_back, np.linspace(0, 36_000, 200))

        self.assertGreater(backtrack(route), 0.8)
        self.assertEqual(backtrack(straight_route()), 0)

    def test_a_route_that_drives_a_road_twice_is_not_a_good_option(self):
        fastest, clean = straight_route(), straight_route(0.8, hours=11)

        # The same detour, with a side trip of one degree out and back in the middle.
        side_trip = np.concatenate([np.linspace(-92, -93, 30), np.linspace(-93, -92, 30)])
        half = len(clean.lats) // 2
        lons = np.concatenate([clean.lons[:half], side_trip, clean.lons[half:]])
        lats = np.concatenate([clean.lats[:half], np.full(60, clean.lats[half]), clean.lats[half:]])
        with_side_trip = RouteLine(lats, lons, np.linspace(0, clean.duration_s, len(lats)))

        self.assertEqual(len(good_options([fastest, clean])), 2)
        self.assertEqual(len(good_options([fastest, with_side_trip])), 1)
