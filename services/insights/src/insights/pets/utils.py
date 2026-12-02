from uuid import UUID

from insights.pets.schemas import WeightPointOut, WeightTrendResponse
from insights.pets.weight_trend import WeightPoint, WeightTrend


def points_out(points: tuple[WeightPoint, ...]) -> list[WeightPointOut]:
    return [WeightPointOut(measured_at=point.measured_at, kg=point.kg) for point in points]


def weight_trend_response(pet_id: UUID, trend: WeightTrend) -> WeightTrendResponse:
    expectation = trend.expectation
    return WeightTrendResponse(
        pet_id=pet_id,
        points=len(trend.history),
        history=points_out(trend.history),
        slope_kg_per_month=trend.slope_kg_per_month,
        slope_pct_per_month=trend.slope_pct_per_month,
        last_kg=trend.last.kg if trend.last else None,
        last_measured_at=trend.last.measured_at if trend.last else None,
        expected_kg=expectation.expected_kg if expectation else None,
        delta_pct=expectation.delta_pct if expectation else None,
        anomaly=expectation.anomaly if expectation else False,
        projection=points_out(trend.projection),
        verdict=trend.verdict,
    )
