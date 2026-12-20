from rest_framework.exceptions import APIException


class TripNotRoutable(APIException):
    """The request is valid but no truck trip can be planned for it."""

    status_code = 422
    default_detail = "No truck route was found between these places. Try a nearby city."
    default_code = "trip_not_routable"


class UpstreamUnavailable(APIException):
    """A routing, geocoding or weather provider failed or refused the request."""

    status_code = 502
    default_code = "upstream_unavailable"


class RateLimited(UpstreamUnavailable):
    """A provider refused the request because of its usage limits. `reason` is its own text."""

    def __init__(self, detail: str, reason: str):
        super().__init__(detail)
        self.reason = reason
