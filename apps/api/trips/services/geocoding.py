"""Place search through Photon (OpenStreetMap data), limited to North America."""

from django.core.cache import cache

from .http import request

PHOTON_URL = "https://photon.komoot.io/api/"
NORTH_AMERICA_BBOX = "-170,14,-52,72"
COUNTRIES = {"US", "CA", "MX"}


def search_places(query: str) -> list[dict]:
    key = f"geocode:{query.casefold().encode().hex()}"
    places = cache.get(key)
    if places is None:
        response = request(
            "place search",
            "GET",
            PHOTON_URL,
            params={"q": query, "limit": 10, "lang": "en", "bbox": NORTH_AMERICA_BBOX},
        )
        response.raise_for_status()
        places = _to_places(response.json()["features"])
        cache.set(key, places, 24 * 3600)
    return places


def _to_places(features: list[dict]) -> list[dict]:
    places = {}
    for feature in features:
        props = feature["properties"]
        if props.get("countrycode") not in COUNTRIES:
            continue
        lon, lat = feature["geometry"]["coordinates"]
        label = _label(props)
        places.setdefault(label, {"label": label, "lat": lat, "lon": lon})
    return list(places.values())[:6]


def _label(props: dict) -> str:
    street = " ".join(filter(None, [props.get("housenumber"), props.get("street")]))
    parts = [props.get("name"), street, props.get("city"), props.get("state")]
    if props["countrycode"] != "US":
        parts.append(props.get("country"))
    return ", ".join(dict.fromkeys(filter(None, parts)))
