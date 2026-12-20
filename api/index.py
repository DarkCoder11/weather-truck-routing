"""Vercel entry point for the Django app in apps/api.

Vercel only looks for functions in a top-level `api` folder, so this file stays here.
"""

import sys
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parent.parent

sys.path.insert(0, str(REPOSITORY_ROOT / "apps" / "api"))

from config.wsgi import application as app  # noqa: E402, F401
