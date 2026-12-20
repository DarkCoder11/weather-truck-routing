import numpy as np
from django.test import SimpleTestCase

from trips.domain.geometry import decode_polyline
from trips.domain.route_comparison import backtrack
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
