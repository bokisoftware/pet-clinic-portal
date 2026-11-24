from datetime import timedelta
from uuid import uuid4

from tests.factories import (
    CLINIC_ID,
    NOW,
    OTHER_CLINIC_ID,
    appointment,
    appointment_event,
    bearer,
    synthetic_history,
    weight_event,
)
from tests.integration.conftest import ApiHarness

DEMO_ADMIN = bearer("admin", demo="demo-session")
REAL_ADMIN = bearer("admin", sub="admin", clinic_id=CLINIC_ID)
CLINIC_PATHS = ("forecast", "no-show-stats", "retention", "weekly-anomalies")


async def test_demo_admin_reads_only_the_clinic_of_its_token(api: ApiHarness) -> None:
    for record in synthetic_history(300):
        await api.project(appointment_event(record))
    elsewhere = appointment(clinic_id=OTHER_CLINIC_ID)
    await api.project(appointment_event(elsewhere))
    for path in CLINIC_PATHS:
        own = await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/{path}", headers=DEMO_ADMIN)
        assert own.status_code == 200
        other = await api.client.get(f"/api/insights/clinics/{OTHER_CLINIC_ID}/{path}", headers=DEMO_ADMIN)
        assert other.status_code == 404
        assert other.json()["code"] == "NOT_FOUND"
        real = await api.client.get(f"/api/insights/clinics/{OTHER_CLINIC_ID}/{path}", headers=REAL_ADMIN)
        assert real.status_code == 200


async def test_demo_admin_risk_and_weight_trend_skip_other_clinics(api: ApiHarness) -> None:
    upcoming = appointment()
    elsewhere = appointment(clinic_id=OTHER_CLINIC_ID)
    for record in (upcoming, elsewhere):
        await api.project(appointment_event(record))
    ids = f"{upcoming.appointment_id},{elsewhere.appointment_id}"
    risk = await api.client.get(f"/api/insights/appointments/risk?ids={ids}", headers=DEMO_ADMIN)
    assert [item["appointmentId"] for item in risk.json()] == [str(upcoming.appointment_id)]
    everyone = await api.client.get(f"/api/insights/appointments/risk?ids={ids}", headers=REAL_ADMIN)
    assert len(everyone.json()) == 2
    own_pet, other_pet = uuid4(), uuid4()
    await api.project(weight_event(own_pet, 30.0, NOW - timedelta(days=10)))
    await api.project(weight_event(other_pet, 30.0, NOW - timedelta(days=10), clinic_id=OTHER_CLINIC_ID))
    own = await api.client.get(f"/api/insights/pets/{own_pet}/weight-trend", headers=DEMO_ADMIN)
    assert own.status_code == 200
    other = await api.client.get(f"/api/insights/pets/{other_pet}/weight-trend", headers=DEMO_ADMIN)
    assert other.status_code == 404


async def test_demo_admin_without_a_clinic_is_refused(api: ApiHarness) -> None:
    headers = bearer("admin", clinic_id=None, demo="demo-session")
    response = await api.client.get(f"/api/insights/clinics/{CLINIC_ID}/forecast", headers=headers)
    assert response.status_code == 403
