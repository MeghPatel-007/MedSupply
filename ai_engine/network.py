"""Simulated road network facts used by FR-3 lateral redistribution.

Transit cost and shelf-life budget live here, not in the baseline dataset, so a
planner reads network facts from one place.
"""

TRANSIT_DAYS = 1.0
UNKNOWN_DISTANCE_KM = 999.0
FACILITY_DISTANCES: dict[frozenset[str], float] = {
    frozenset(("A", "B")): 45.0,
    frozenset(("B", "C")): 60.0,
    frozenset(("A", "C")): 105.0,
}


def distance_between(donor_id: str, recipient_id: str) -> float:
    """Road distance for the pair; an unlisted pair counts as far away."""
    return FACILITY_DISTANCES.get(frozenset((donor_id, recipient_id)), UNKNOWN_DISTANCE_KM)
