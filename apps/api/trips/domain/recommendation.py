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
    ranking = [route["id"] for route in ranked]

    if best["summary"]["max_risk"] == Risk.NO_TRAVEL.name:
        return {
            "ranking": ranking,
            "route_id": None,
            "reason": "Every route crosses No Travel weather at this departure time. Delay the trip.",
        }

    return {"ranking": ranking, "route_id": best["id"], "reason": _reason(best, ranked)}


def _reason(best: dict, ranked: list[dict]) -> str:
    """Explain the pick against the fastest route, or against the runner-up if it is the fastest."""
    if len(ranked) == 1:
        return f"Route {best['id']} is the only truck route found for this trip."

    fastest = min(ranked, key=lambda route: route["summary"]["duration_s"])
    if fastest is best:
        return f"Route {best['id']} is the fastest and {_advantage(best, ranked[1])}."

    extra_seconds = best["summary"]["duration_s"] - fastest["summary"]["duration_s"]

    return (
        f"Route {best['id']} {_advantage(best, fastest)}. "
        f"It takes {_duration(extra_seconds)} longer than Route {fastest['id']}, the fastest option."
    )


def _duration(seconds: float) -> str:
    hours, minutes = divmod(round(seconds / 60), 60)

    return f"{hours} h {minutes} min" if hours else f"{minutes} min"


def _advantage(best: dict, rival: dict) -> str:
    """The first measure on which `best` beats `rival`, in the order they are compared."""
    for name, value in CRITERIA[:-1]:
        ours, theirs = value(best["summary"]), value(rival["summary"])

        if ours != theirs:
            comparison = "lower" if name == "average risk" else "fewer"
            return f"has {comparison} {name} than Route {rival['id']}, {ours} against {theirs}"

    return f"has the same weather risk as Route {rival['id']}"
