"""Formulas and thresholds shared by forecasting and planning."""

from ai_engine.schemas import MedicineForecast

# A recommendation smaller than one unit is not worth an approval decision.
MIN_TRANSFER_UNITS = 1.0
MIN_ORDER_UNITS = 1.0

# FR-4 network defaults: one delivery day in transit, one day between reviews.
REVIEW_PERIOD_DAYS = 1.0
# Float slack so an exactly-at-threshold projection still triggers the formula.
COMPARISON_TOLERANCE = 1e-9


def reorder_point(forecast: MedicineForecast) -> float:
    """FR-4: ROP = D_pred * L + S_safe."""
    return forecast.predicted_daily_demand * forecast.lead_time_days + forecast.safety_stock


def days_of_inventory(on_hand: float, demand: float, epsilon: float) -> float:
    """FR-1: DOI = I / max(D_pred, epsilon), so a silent facility never divides by zero."""
    return float(on_hand / max(demand, epsilon))

