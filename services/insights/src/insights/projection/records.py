from dataclasses import dataclass
from datetime import date, datetime
from typing import Final
from uuid import UUID

from sqlalchemy import RowMapping

from insights.events.types import AppointmentStatus, Species, Urgency

FINISHED_STATUSES: Final[frozenset[AppointmentStatus]] = frozenset({"completed", "no_show"})
UPCOMING_STATUSES: Final[frozenset[AppointmentStatus]] = frozenset({"requested", "confirmed"})


@dataclass(frozen=True, slots=True)
class AppointmentRecord:
    appointment_id: UUID
    clinic_id: UUID
    clinic_timezone: str
    pet_id: UUID
    owner_user_id: UUID
    vet_user_id: UUID
    species: Species
    pet_birth_date: date | None
    booked_at: datetime
    starts_at: datetime
    ends_at: datetime
    status: AppointmentStatus
    reason: str
    urgency: Urgency | None
    clinic_name: str | None = None
    status_time: datetime | None = None

    @property
    def is_finished(self) -> bool:
        return self.status in FINISHED_STATUSES

    @property
    def outcome_known_at(self) -> datetime:
        return max(self.status_time or self.ends_at, self.starts_at)

    @property
    def is_no_show(self) -> bool:
        return self.status == "no_show"

    @classmethod
    def from_row(cls, row: RowMapping) -> "AppointmentRecord":
        return cls(
            appointment_id=row["appointment_id"],
            clinic_id=row["clinic_id"],
            clinic_timezone=row["clinic_timezone"],
            pet_id=row["pet_id"],
            owner_user_id=row["owner_user_id"],
            vet_user_id=row["vet_user_id"],
            species=row["species"],
            pet_birth_date=row["pet_birth_date"],
            booked_at=row["booked_at"],
            starts_at=row["starts_at"],
            ends_at=row["ends_at"],
            status=row["status"],
            reason=row["reason"],
            urgency=row["urgency"],
            clinic_name=row["clinic_name"],
            status_time=row["status_time"],
        )


@dataclass(frozen=True, slots=True)
class WeightRecord:
    record_id: UUID
    pet_id: UUID
    clinic_id: UUID
    owner_user_id: UUID
    kg: float
    measured_at: datetime

    @classmethod
    def from_row(cls, row: RowMapping) -> "WeightRecord":
        return cls(
            record_id=row["record_id"],
            pet_id=row["pet_id"],
            clinic_id=row["clinic_id"],
            owner_user_id=row["owner_user_id"],
            kg=row["kg"],
            measured_at=row["measured_at"],
        )


@dataclass(frozen=True, slots=True)
class ClinicProfile:
    clinic_id: UUID
    name: str | None
    timezone: str

    @classmethod
    def from_row(cls, row: RowMapping) -> "ClinicProfile":
        return cls(clinic_id=row["clinic_id"], name=row["name"], timezone=row["timezone"])
