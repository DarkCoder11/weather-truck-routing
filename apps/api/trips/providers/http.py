"""The one place that talks to outside services and translates their failures."""

import httpx

from trips.errors import RateLimited, UpstreamUnavailable

# Shared client: keeps connections open between the calls one plan makes.
_client = httpx.Client(
    timeout=httpx.Timeout(25, connect=8),
    transport=httpx.HTTPTransport(retries=2),
    headers={"User-Agent": "weather-truck-routing/1.0"},
)


def request(service: str, method: str, url: str, **kwargs) -> httpx.Response:
    """Call a provider, turning network errors, 429s and 5xxs into UpstreamUnavailable."""
    try:
        response = _client.request(method, url, **kwargs)
    except httpx.HTTPError as error:
        raise UpstreamUnavailable(f"The {service} service did not respond. Please try again.") from error

    if response.status_code == 429:
        raise RateLimited(
            f"The {service} service has reached its usage limit. Try again later.", response.text
        )

    if response.status_code >= 500:
        raise UpstreamUnavailable(f"The {service} service is having problems. Please try again.")

    return response
