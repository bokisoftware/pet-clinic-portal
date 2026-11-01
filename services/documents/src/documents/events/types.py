from typing import Final, Literal

APPOINTMENTS_TOPIC: Final = "petportal.appointments"
PETS_TOPIC: Final = "petportal.pets"
CONSUMED_TOPICS: Final = (APPOINTMENTS_TOPIC, PETS_TOPIC)

type AppointmentStatus = Literal["requested", "confirmed", "completed", "cancelled", "no_show"]

APPOINTMENT_STATUSES: Final[tuple[AppointmentStatus, ...]] = (
    "requested",
    "confirmed",
    "completed",
    "cancelled",
    "no_show",
)
APPOINTMENT_TYPES: Final = frozenset(f"petportal.appointment.{status}.v1" for status in APPOINTMENT_STATUSES)
PET_TYPES: Final = frozenset({"petportal.pet.created.v1", "petportal.pet.updated.v1"})
