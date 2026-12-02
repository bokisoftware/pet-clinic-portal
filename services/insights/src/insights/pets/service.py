from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncConnection

from insights.pets.weight_trend import WeightPoint, WeightTrend, weight_trend
from insights.repository import latest_pet_appointment, pet_weights
from petportal_service.auth import Principal
from petportal_service.errors import not_found


async def pet_weight_trend(connection: AsyncConnection, principal: Principal, pet_id: UUID) -> WeightTrend:
    rows = await pet_weights(connection, pet_id)
    if rows:
        clinic_id, owner_user_id = rows[-1].clinic_id, rows[-1].owner_user_id
    else:
        appointment = await latest_pet_appointment(connection, pet_id)
        if appointment is None:
            raise not_found("Pet not found")
        clinic_id, owner_user_id = appointment.clinic_id, appointment.owner_user_id
    if not principal.can_see(clinic_id, owner_user_id):
        raise not_found("Pet not found")
    return weight_trend([WeightPoint(measured_at=row.measured_at, kg=row.kg) for row in rows])
