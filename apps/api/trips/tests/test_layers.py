"""Keeps the layers honest: domain <- providers <- services <- views."""

import re
from pathlib import Path

from django.test import SimpleTestCase

TRIPS = Path(__file__).resolve().parent.parent

FORBIDDEN = {
    "domain": r"django|rest_framework|httpx|trips\.(errors|providers|services)",
    "providers": r"trips\.services",
}


class LayerTests(SimpleTestCase):
    def test_lower_layers_do_not_import_higher_ones(self):
        for layer, forbidden in FORBIDDEN.items():
            for module in (TRIPS / layer).glob("*.py"):
                with self.subTest(module=module.name):
                    self.assertNotRegex(
                        module.read_text(), re.compile(rf"^(from|import) ({forbidden})", re.M)
                    )
