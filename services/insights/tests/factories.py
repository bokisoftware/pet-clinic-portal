import random
import time
from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import jwt

from insights.events.types import SPECIES, AppointmentStatus
from insights.projection.records import AppointmentRecord

NOW = datetime(2026, 10, 31, 9, 0, tzinfo=UTC)
CLINIC_ID = UUID("0c000000-0000-4000-8000-000000000001")
OTHER_CLINIC_ID = UUID("0c000000-0000-4000-8000-000000000002")
OWNER_USER_ID = UUID("0e000000-0000-4000-8000-000000000001")
VET_USER_ID = UUID("0e000000-0000-4000-8000-000000000002")
JWT_SECRET = "test-secret-that-is-long-enough-for-hs256"
CONTRACTS_DIR = Path(__file__).resolve().parents[3] / "contracts" / "events"
INCOMING_TRACEPARENT = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
INCOMING_TRACE_ID = 0x4BF92F3577B34DA6A3CE929D0E0E4736
INCOMING_SPAN_ID = 0x00F067AA0BA902B7


class FakeClock:
    def __init__(self, now: datetime = NOW) -> None:
        self.now = now

    def __call__(self) -> datetime:
        return self.now

    def advance(self, delta: timedelta) -> None:
        self.now += delta


def appointment(
    *,
    starts_at: datetime = NOW + timedelta(days=2),
    booked_at: datetime | None = None,
    status: AppointmentStatus = "confirmed",
    owner_user_id: UUID = OWNER_USER_ID,
    clinic_id: UUID = CLINIC_ID,
    appointment_id: UUID | None = None,
    pet_id: UUID | None = None,
    reason: str = "Annual check-up",
) -> AppointmentRecord:
    return AppointmentRecord(
        appointment_id=appointment_id or uuid4(),
        clinic_id=clinic_id,
        clinic_timezone="Europe/Berlin",
        pet_id=pet_id or uuid4(),
        owner_user_id=owner_user_id,
        vet_user_id=VET_USER_ID,
        species="dog",
        pet_birth_date=date(2020, 5, 1),
        booked_at=booked_at or starts_at - timedelta(days=5),
        starts_at=starts_at,
        ends_at=starts_at + timedelta(minutes=30),
        status=status,
        reason=reason,
        urgency="routine",
        clinic_name="North Paws Veterinary Clinic",
    )


def synthetic_history(rows: int, seed: int = 7, end: datetime = NOW) -> list[AppointmentRecord]:
    generator = random.Random(seed)
    owners = [uuid4() for _ in range(60)]
    flaky = set(owners[:12])
    records = []
    for index in range(rows):
        owner = generator.choice(owners)
        starts = end - timedelta(days=730) + timedelta(hours=index * (730 * 24 / rows))
        starts = starts.replace(minute=0, second=0, microsecond=0)
        lead_days = generator.choice([0, 1, 3, 7, 14, 30, 60])
        base = 0.04 + (0.35 if owner in flaky else 0.0) + (0.12 if lead_days >= 30 else 0.0)
        status: AppointmentStatus = "no_show" if generator.random() < base else "completed"
        if generator.random() < 0.05:
            status = "cancelled"
        record = appointment(
            starts_at=starts,
            booked_at=starts - timedelta(days=lead_days, hours=2),
            status=status,
            owner_user_id=owner,
            reason="x" * generator.randint(5, 80),
        )
        records.append(
            replace(
                record,
                species=generator.choice(SPECIES),
                status_time=record.ends_at + timedelta(minutes=generator.randint(0, 120)),
            )
        )
    return records


def drifting_history(owners: int, seed: int = 11, end: datetime = NOW) -> list[AppointmentRecord]:
    generator = random.Random(seed)
    records = []
    for _ in range(owners):
        owner = uuid4()
        turns_flaky = generator.random() < 0.3
        first = end - timedelta(days=generator.randint(90, 700), hours=generator.randint(0, 9))
        for visit in range(6):
            starts = (first + timedelta(days=10 * visit)).replace(minute=0, second=0, microsecond=0)
            chance = 0.7 if turns_flaky and visit >= 2 else 0.03
            status: AppointmentStatus = "no_show" if generator.random() < chance else "completed"
            record = appointment(
                starts_at=starts, booked_at=starts - timedelta(days=45), status=status, owner_user_id=owner
            )
            records.append(replace(record, status_time=record.ends_at))
    return records


def token(
    role: str,
    *,
    sub: UUID | str = VET_USER_ID,
    clinic_id: UUID | None = CLINIC_ID,
    secret: str = JWT_SECRET,
    expires_in: int = 900,
    demo: str | None = None,
) -> str:
    issued = int(time.time())
    claims: dict[str, Any] = {"sub": str(sub), "role": role, "iat": issued, "exp": issued + expires_in}
    if clinic_id is not None:
        claims["clinicId"] = str(clinic_id)
    if demo is not None:
        claims["demo"] = demo
    return jwt.encode(claims, secret, algorithm="HS256")


def bearer(role: str, **kwargs: Any) -> dict[str, str]:
    return {"authorization": f"Bearer {token(role, **kwargs)}"}


def appointment_event(
    record: AppointmentRecord, *, time: datetime | None = None, event_id: UUID | None = None
) -> dict[str, Any]:
    return {
        "specversion": "1.0",
        "id": str(event_id or uuid4()),
        "source": "/petportal/api",
        "type": f"petportal.appointment.{record.status}.v1",
        "time": (time or record.booked_at).isoformat(),
        "subject": str(record.appointment_id),
        "datacontenttype": "application/json",
        "data": {
            "appointmentId": str(record.appointment_id),
            "clinicId": str(record.clinic_id),
            "clinicName": record.clinic_name,
            "clinicTimezone": record.clinic_timezone,
            "petId": str(record.pet_id),
            "petName": "Max",
            "species": record.species,
            "petBirthDate": record.pet_birth_date.isoformat() if record.pet_birth_date else None,
            "ownerId": str(uuid4()),
            "ownerUserId": str(record.owner_user_id),
            "vetUserId": str(record.vet_user_id),
            "startsAt": record.starts_at.isoformat(),
            "endsAt": record.ends_at.isoformat(),
            "bookedAt": record.booked_at.isoformat(),
            "status": record.status,
            "reason": record.reason,
            "urgency": record.urgency,
        },
    }


def weight_event(
    pet_id: UUID,
    kg: float,
    measured_at: datetime,
    *,
    record_id: UUID | None = None,
    clinic_id: UUID = CLINIC_ID,
    owner_user_id: UUID = OWNER_USER_ID,
    event_id: UUID | None = None,
) -> dict[str, Any]:
    return record_event(
        pet_id,
        "weight",
        {"kg": kg},
        measured_at,
        record_id=record_id,
        clinic_id=clinic_id,
        owner_user_id=owner_user_id,
        event_id=event_id,
    )


def record_event(
    pet_id: UUID,
    kind: str,
    data: dict[str, Any],
    occurred_at: datetime,
    *,
    record_id: UUID | None = None,
    clinic_id: UUID = CLINIC_ID,
    owner_user_id: UUID = OWNER_USER_ID,
    event_id: UUID | None = None,
) -> dict[str, Any]:
    return {
        "specversion": "1.0",
        "id": str(event_id or uuid4()),
        "source": "/petportal/api",
        "type": "petportal.record.created.v1",
        "time": occurred_at.isoformat(),
        "subject": str(pet_id),
        "datacontenttype": "application/json",
        "data": {
            "recordId": str(record_id or uuid4()),
            "petId": str(pet_id),
            "clinicId": str(clinic_id),
            "ownerUserId": str(owner_user_id),
            "kind": kind,
            "occurredAt": occurred_at.isoformat(),
            "data": data,
        },
    }


def weekly_weights(start: datetime, kilos: list[float]) -> Iterator[tuple[datetime, float]]:
    for index, kg in enumerate(kilos):
        yield start + timedelta(days=30 * index), kg
