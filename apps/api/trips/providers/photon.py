"""Place search through Photon (OpenStreetMap data), limited to North America."""

from django.core.cache import cache

from trips.errors import UpstreamUnavailable

from .http import request

PHOTON_URL = "https://photon.komoot.io/api/"
NORTH_AMERICA_BBOX = "-170,14,-52,72"
COUNTRIES = {"US", "CA", "MX"}
MAX_PLACES = 6
CACHE_SECONDS = 24 * 3600


def search_places(query: str) -> list[dict]:
    key = f"geocode:{query.casefold().encode().hex()}"
    places = cache.get(key)
    if places is not None:
        return places

    response = request(
        "place search",
        "GET",
        PHOTON_URL,
        params={"q": query, "limit": 10, "lang": "en", "bbox": NORTH_AMERICA_BBOX},
    )
    if response.status_code != 200:
        raise UpstreamUnavailable("The place search rejected the request. Please try again.")

    places = _to_places(response.json()["features"])
    cache.set(key, places, CACHE_SECONDS)

    return places


def _to_places(features: list[dict]) -> list[dict]:
    """Labelled places in the supported countries, without repeating a label."""
    places = {}

    for feature in features:
        props = feature["properties"]
        if props.get("countrycode") not in COUNTRIES:
            continue

        lon, lat = feature["geometry"]["coordinates"]
        label = _label(props)
        places.setdefault(label, {"label": label, "lat": lat, "lon": lon})

    return list(places.values())[:MAX_PLACES]


def _label(props: dict) -> str:
    street = " ".join(filter(None, [props.get("housenumber"), props.get("street")]))
    parts = [props.get("name"), street, props.get("city"), props.get("state")]
    if props["countrycode"] != "US":
        parts.append(props.get("country"))

    # Cities repeat their own name as `city`, so drop blanks and duplicates.
    return ", ".join(dict.fromkeys(filter(None, parts)))
