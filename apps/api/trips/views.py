from rest_framework.response import Response
from rest_framework.views import APIView

from .providers.photon import search_places
from .serializers import PlanRequestSerializer
from .services.plan_trip import plan_trip

MIN_QUERY_LENGTH = 2
MAX_QUERY_LENGTH = 200


class GeocodeView(APIView):
    """Places matching what the driver has typed so far."""

    throttle_scope = "geocode"

    def get(self, request):
        query = request.query_params.get("q", "").strip()[:MAX_QUERY_LENGTH]
        places = search_places(query) if len(query) >= MIN_QUERY_LENGTH else []

        return Response(places)


class PlanView(APIView):
    """Compares three routes for one trip."""

    throttle_scope = "plan"

    def post(self, request):
        serializer = PlanRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        return Response(plan_trip(**serializer.validated_data))
