"""Ranks assessed routes by the assessment's order of preference."""

from .risk import Risk

# (name shown to the driver, value to minimise). No Travel comes first: the brief ranks
# Severe miles down, and a closed road is worse than any of those.
CRITERIA = (
    ("No Travel miles", lambda s: round(s["miles_by_risk"]["NO_TRAVEL"])),
    ("Severe miles", lambda s: round(s["miles_by_risk"]["SEVERE"])),
    ("High miles", lambda s: round(s["miles_by_risk"]["HIGH"])),
    ("average risk", lambda s: s["average_risk"]),
    ("travel time", lambda s: s["duration_s"]),
)


def recommend(routes: list[dict]) -> dict:
    """Return the ranking, the best route (None if every route is No Travel) and why."""
    ranked = sorted(routes, key=lambda route: [value(route["summary"]) for _, value in CRITERIA])
    best = ranked[0]
    result = {"ranking": [route["id"] for route in ranked]}
    if best["summary"]["max_risk"] == Risk.NO_TRAVEL.name:
        return result | {
            "route_id": None,
            "reason": "Every route crosses No Travel weather at this departure time. Delay the trip.",
        }
    return result | {"route_id": best["id"], "reason": _reason(best, ranked)}


def _reason(best: dict, ranked: list[dict]) -> str:
    if len(ranked) == 1:
        return f"Route {best['id']} is the only truck route found for this trip."
    reason = f"Route {best['id']} {_deciding_difference(best, ranked[1])}."
    fastest = min(ranked, key=lambda route: route["summary"]["duration_s"])
    extra_minutes = round((best["summary"]["duration_s"] - fastest["summary"]["duration_s"]) / 60)
    if extra_minutes >= 1:
        hours, minutes = divmod(extra_minutes, 60)
        extra = f"{hours} h {minutes} min" if hours else f"{minutes} min"
        reason += f" It takes {extra} longer than Route {fastest['id']}, the fastest option."
    return reason


def _deciding_difference(best: dict, runner_up: dict) -> str:
    for name, value in CRITERIA:
        ours, theirs = value(best["summary"]), value(runner_up["summary"])
        if ours == theirs:
            continue
        if name == "travel time":
            return f"is the fastest, and its weather risk is equal to Route {runner_up['id']}"
        if name == "average risk":
            return f"has the lowest average risk, {ours:.2f} against {theirs:.2f} on Route {runner_up['id']}"
        return f"has the fewest {name}, {ours} against {theirs} on Route {runner_up['id']}"
    return f"matches Route {runner_up['id']} on every measure"
