from typing import Final, Literal

APPOINTMENTS_TOPIC: Final = "petportal.appointments"
RECORDS_TOPIC: Final = "petportal.records"
INSIGHTS_TOPIC: Final = "petportal.insights"
CONSUMED_TOPICS: Final = (APPOINTMENTS_TOPIC, RECORDS_TOPIC)

INSIGHTS_SOURCE: Final = "/petportal/insights"
RECORD_CREATED_TYPE: Final = "petportal.record.created.v1"
WEIGHT_ANOMALY_TYPE: Final = "petportal.insight.weight_anomaly.v1"
NO_SHOW_RISK_TYPE: Final = "petportal.insight.no_show_risk.v1"

type AppointmentStatus = Literal["requested", "confirmed", "completed", "cancelled", "no_show"]
type Species = Literal["dog", "cat", "rabbit", "bird", "reptile", "other"]
type Urgency = Literal["routine", "soon", "urgent"]
type RecordKind = Literal[
    "weight", "vaccination", "medication", "visit", "note", "lab", "imaging", "procedure", "allergy"
]

APPOINTMENT_STATUSES: Final[tuple[AppointmentStatus, ...]] = (
    "requested",
    "confirmed",
    "completed",
    "cancelled",
    "no_show",
)
SPECIES: Final[tuple[Species, ...]] = ("dog", "cat", "rabbit", "bird", "reptile", "other")
APPOINTMENT_TYPES: Final = frozenset(f"petportal.appointment.{status}.v1" for status in APPOINTMENT_STATUSES)
