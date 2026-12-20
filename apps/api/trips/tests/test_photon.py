from unittest.mock import patch

import httpx
from django.core.cache import cache
from django.test import SimpleTestCase

from trips.providers import photon


class PhotonTests(SimpleTestCase):
    def setUp(self):
        cache.clear()

    def test_a_rejected_search_is_reported_instead_of_crashing(self):
        with patch.object(photon, "request", return_value=httpx.Response(400)):
            response = self.client.get("/api/geocode?q=Dallas")

        self.assertEqual(response.status_code, 502)
        self.assertIn("place search", response.json()["detail"])

    def test_labels_skip_repeated_names_and_unsupported_countries(self):
        def feature(**properties):
            return {"properties": properties, "geometry": {"coordinates": [-96.8, 32.8]}}

        places = photon._to_places(
            [
                feature(name="Dallas", city="Dallas", state="Texas", countrycode="US"),
                feature(name="Dallas", state="Moray", countrycode="GB"),
            ]
        )

        self.assertEqual(places, [{"label": "Dallas, Texas", "lat": 32.8, "lon": -96.8}])
