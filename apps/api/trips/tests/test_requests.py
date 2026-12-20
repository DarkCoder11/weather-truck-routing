"""What the API accepts and refuses, and what it says when an outside service fails."""

import json
from datetime import timedelta
from pathlib import Path
from unittest.mock import patch

import httpx
from django.core.cache import cache
from django.test import SimpleTestCase
from django.utils import timezone

from trips.errors import RateLimited, UpstreamUnavailable
from trips.providers import http
from trips.serializers import PlanRequestSerializer
from trips.services import plan_trip

from .factories import constant_forecast, straight_route

RECORDED_PLAN = Path(__file__).resolve().parents[3] / "e2e" / "fixtures" / "storm-trip.json"


def trip(**changes) -> dict:
    return {
        "origin": {"lat": 41, "lon": -88},
        "destination": {"lat": 41, "lon": -96},
        "departure": (timezone.now() + timedelta(hours=1)).isoformat(),
        "load_lb": 42_000,
        "interval_mi": 25,
    } | changes


class PlanRequestTests(SimpleTestCase):
    def errors_for(self, **changes) -> set[str]:
        serializer = PlanRequestSerializer(data=trip(**changes))
        serializer.is_valid()

        return set(serializer.errors)

    def test_accepts_the_limits(self):
        now = timezone.now()

        self.assertEqual(self.errors_for(), set())
        self.assertEqual(self.errors_for(load_lb=0), set())
        self.assertEqual(self.errors_for(load_lb=80_000), set())
        self.assertEqual(self.errors_for(departure=(now - timedelta(minutes=59)).isoformat()), set())
        self.assertEqual(self.errors_for(departure=(now + timedelta(days=7, hours=23)).isoformat()), set())

        for interval in (10, 25, 50):
            self.assertEqual(self.errors_for(interval_mi=interval), set())

    def test_refuses_anything_beyond_them(self):
        now = timezone.now()

        self.assertEqual(self.errors_for(load_lb=-1), {"load_lb"})
        self.assertEqual(self.errors_for(load_lb=80_001), {"load_lb"})
        self.assertEqual(self.errors_for(load_lb="heavy"), {"load_lb"})
        self.assertEqual(self.errors_for(interval_mi=20), {"interval_mi"})
        self.assertEqual(self.errors_for(departure=(now - timedelta(minutes=61)).isoformat()), {"departure"})
        self.assertEqual(
            self.errors_for(departure=(now + timedelta(days=8, minutes=1)).isoformat()), {"departure"}
        )
        self.assertEqual(self.errors_for(origin={"lat": 91, "lon": 0}), {"origin"})
        self.assertEqual(self.errors_for(origin={"lat": 41}), {"origin"})
        self.assertEqual(self.errors_for(destination={"lat": 41, "lon": -88}), {"destination"})

    def test_refuses_broken_json_and_the_wrong_method(self):
        broken = self.client.post("/api/plan", "{oops", content_type="application/json")

        self.assertEqual(broken.status_code, 400)
        self.assertEqual(self.client.get("/api/plan").status_code, 405)

    def test_a_search_needs_two_letters(self):
        self.assertEqual(self.client.get("/api/geocode?q=a").json(), [])
        self.assertEqual(self.client.get("/api/geocode").json(), [])


class LongTripTests(SimpleTestCase):
    def plan(self, hours: float) -> tuple[dict, dict]:
        """Plan a trip of this many hours. Also returns the days asked of the weather service."""
        asked = {}

        def fake_fetch(points, start, end):
            asked.update(start=start, end=end)

            return {point: constant_forecast(int(start.timestamp()) - 3600) for point in points}

        with (
            patch.object(plan_trip, "find_routes", return_value=[straight_route(hours=hours)]),
            patch.object(plan_trip, "fetch_forecasts", side_effect=fake_fetch),
        ):
            response = self.client.post("/api/plan", trip(), content_type="application/json")

        return response.json(), asked

    def test_the_forecast_covers_the_slider_and_the_whole_drive(self):
        _, short = self.plan(hours=5)
        plan, long = self.plan(hours=70)

        self.assertEqual(short["end"] - short["start"], timedelta(hours=48))
        self.assertGreaterEqual(long["end"] - long["start"], timedelta(hours=70))
        self.assertEqual(len(plan["heatmap"]["layers"]["risk"][0]), 49)

    def test_the_answer_has_the_shape_the_browser_tests_use(self):
        """The end-to-end tests replay a recorded plan. This fails when the recording is outdated."""
        plan, _ = self.plan(hours=5)
        recorded = json.loads(RECORDED_PLAN.read_text())

        def shape(value):
            if isinstance(value, dict):
                return {key: shape(item) for key, item in value.items()}

            return type(value) in (int, float) or type(value)

        for part in ("recommendation", "heatmap"):
            self.assertEqual(shape(plan[part]), shape(recorded[part]))

        self.assertEqual(set(plan), set(recorded))
        self.assertEqual(shape(plan["routes"][0]["summary"]), shape(recorded["routes"][0]["summary"]))
        self.assertEqual(
            shape(plan["routes"][0]["checkpoints"][0]), shape(recorded["routes"][0]["checkpoints"][0])
        )


class ProviderFailureTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def test_every_failure_of_a_service_becomes_a_message_for_the_driver(self):
        failures = [
            (httpx.Response(500), UpstreamUnavailable, "having problems"),
            (httpx.Response(429, text="Daily limit"), RateLimited, "usage limit"),
            (httpx.ConnectTimeout("slow"), UpstreamUnavailable, "did not respond"),
        ]

        for answer, error, message in failures:
            with (
                self.subTest(message=message),
                patch.object(http._client, "request", side_effect=[answer]),
                self.assertRaisesRegex(error, message),
            ):
                http.request("weather", "GET", "https://example.test")

    def test_an_unreachable_place_is_explained(self):
        with patch.object(http._client, "request", return_value=httpx.Response(400)):
            response = self.client.post("/api/plan", trip(), content_type="application/json")

        self.assertEqual(response.status_code, 422)
        self.assertIn("No truck route was found", response.json()["detail"])
