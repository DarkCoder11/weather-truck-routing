from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from .services.geometry import haversine_miles

MAX_DAYS_AHEAD = 8  # forecasts end after 16 days, and the trip plus the slider must fit
MIN_TRIP_MI = 1


class PlaceSerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-90, max_value=90)
    lon = serializers.FloatField(min_value=-180, max_value=180)


class PlanRequestSerializer(serializers.Serializer):
    origin = PlaceSerializer()
    destination = PlaceSerializer()
    departure = serializers.DateTimeField()
    load_lb = serializers.IntegerField(min_value=0, max_value=80_000)
    interval_mi = serializers.ChoiceField(choices=[10, 25, 50], default=25)

    def validate_departure(self, value):
        now = timezone.now()
        if value < now - timedelta(hours=1):
            raise serializers.ValidationError("Departure is in the past.")
        if value > now + timedelta(days=MAX_DAYS_AHEAD):
            raise serializers.ValidationError(f"Choose a departure within {MAX_DAYS_AHEAD} days.")
        return value

    def validate(self, attrs):
        start, end = attrs["origin"], attrs["destination"]
        if haversine_miles(start["lat"], start["lon"], end["lat"], end["lon"]) < MIN_TRIP_MI:
            raise serializers.ValidationError({"destination": ["Choose a destination away from the origin."]})
        return attrs
