from dataclasses import dataclass, field
from typing import Any, Final

LAB_PANEL: Final = ("ALT", "Creatinine", "Glucose")
KIDNEY_PANEL: Final = ("Creatinine", "BUN", "Hematocrit")
BIRD_PANEL: Final = ("Glucose", "Total protein", "White blood cells")


@dataclass(frozen=True)
class RecordSpec:
    kind: str
    data: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class ScriptedVisit:
    days_ago: int
    vet: str
    reason: str
    time: str
    records: tuple[RecordSpec, ...]
    unpaid: bool = False
    files: tuple[str, ...] = ()


def weight(kg: float | None = None) -> RecordSpec:
    return RecordSpec("weight", {} if kg is None else {"kg": kg})


def labs(*tests: str) -> RecordSpec:
    return RecordSpec("lab", {"tests": list(tests)})


def xray(region: str, findings: str) -> RecordSpec:
    return RecordSpec("imaging", {"modality": "xray", "region": region, "findings": findings})


def vaccination(vaccine: str) -> RecordSpec:
    return RecordSpec("vaccination", {"vaccine": vaccine})


def diagnosis(text: str, *medications: tuple[str, str, int]) -> RecordSpec:
    return RecordSpec(
        "visit",
        {
            "diagnosis": text,
            "medications": [
                {"name": name, "dosage": dosage, "durationDays": days} for name, dosage, days in medications
            ],
        },
    )


def procedure(name: str) -> RecordSpec:
    return RecordSpec("procedure", {"procedure": name})


def note(text: str) -> RecordSpec:
    return RecordSpec("note", {"text": text})


FIXED_UNPAID_APPOINTMENTS: Final = ("maxEarCompleted",)

FIXED_HISTORIES: Final[dict[str, tuple[ScriptedVisit, ...]]] = {
    "max": (
        ScriptedVisit(
            118,
            "annJames",
            "Limping on the front left leg",
            "15:30",
            (
                weight(),
                labs(*LAB_PANEL),
                xray("Front limb", "No fracture; mild soft tissue swelling around the carpus."),
                diagnosis(
                    "Soft-tissue strain, left carpus",
                    ("Meloxicam oral suspension", "0.1 mg/kg once daily with food", 5),
                ),
            ),
            files=("lab", "imaging"),
        ),
    ),
    "luna": (
        ScriptedVisit(
            160, "benCarter", "Annual check-up", "13:00", (weight(), labs(*LAB_PANEL)), files=("lab",)
        ),
        ScriptedVisit(
            12,
            "annJames",
            "Vomiting",
            "15:00",
            (
                weight(),
                xray("Abdomen", "No foreign body; gas pattern within normal limits."),
                diagnosis("Mild gastritis", ("Maropitant tablets", "1 tablet once daily", 3)),
            ),
            unpaid=True,
            files=("imaging",),
        ),
    ),
    "pepper": (
        ScriptedVisit(
            200,
            "benCarter",
            "Vaccination",
            "13:30",
            (weight(), vaccination("FVRCP"), vaccination("Rabies")),
            files=("vaccination",),
        ),
        ScriptedVisit(
            45,
            "annJames",
            "Drinking more than usual",
            "15:00",
            (
                weight(),
                labs(*KIDNEY_PANEL),
                diagnosis("Early kidney changes; recheck bloods in three months"),
            ),
            files=("lab",),
        ),
        ScriptedVisit(10, "benCarter", "Weight check", "16:00", (weight(),), unpaid=True),
    ),
    "rocky": (
        ScriptedVisit(
            130, "williamClark", "Annual check-up", "13:30", (weight(), labs(*LAB_PANEL)), files=("lab",)
        ),
        ScriptedVisit(
            16,
            "lauraMiller",
            "Coughing",
            "15:30",
            (
                weight(),
                xray("Thorax", "Mild bronchial pattern; heart size normal."),
                diagnosis("Kennel cough", ("Doxycycline tablets", "1 tablet twice daily", 10)),
            ),
            unpaid=True,
            files=("imaging",),
        ),
    ),
    "biscuit": (
        ScriptedVisit(
            140,
            "lauraMiller",
            "Dental check",
            "13:00",
            (weight(), procedure("Molar burring under sedation"), labs(*LAB_PANEL)),
            files=("lab",),
        ),
        ScriptedVisit(
            11,
            "lauraMiller",
            "Not eating hay",
            "15:00",
            (
                weight(),
                xray("Abdomen", "Gas in the caecum; no obstruction."),
                diagnosis("Mild gut stasis", ("Metoclopramide oral solution", "0.5 mg/kg twice daily", 5)),
            ),
            unpaid=True,
            files=("imaging",),
        ),
    ),
    "kiwi": (
        ScriptedVisit(180, "lauraMiller", "Annual check-up", "13:00", (weight(),)),
        ScriptedVisit(
            60,
            "williamClark",
            "Feather plucking",
            "15:30",
            (weight(), labs(*BIRD_PANEL), diagnosis("Feather-destructive behaviour, no infection found")),
            files=("lab",),
        ),
        ScriptedVisit(
            9,
            "lauraMiller",
            "Beak and nail trim",
            "16:00",
            (weight(), procedure("Beak and nail trim")),
            unpaid=True,
        ),
    ),
}

SANDBOX_BISCUIT: Final = (
    ScriptedVisit(
        330,
        "manager",
        "Annual vaccination",
        "10:00",
        (weight(12.3), vaccination("Rabies"), vaccination("DHPP")),
        files=("vaccination",),
    ),
    ScriptedVisit(
        220,
        "second",
        "Ear scratching",
        "11:00",
        (weight(12.5), diagnosis("Otitis externa", ("Otic drops", "5 drops per ear, twice daily", 7))),
    ),
    ScriptedVisit(
        120,
        "second",
        "Limping on a back leg",
        "10:30",
        (
            weight(12.4),
            xray("Hind limb", "No fracture; joints normal for age."),
            labs(*LAB_PANEL),
            diagnosis("Bruised paw pad"),
        ),
        files=("imaging",),
    ),
    ScriptedVisit(
        3,
        "manager",
        "Weight check",
        "11:00",
        (
            weight(13.8),
            note("Owner reports a bigger appetite over the last month. Recheck weight in four weeks."),
        ),
        unpaid=True,
    ),
)

SANDBOX_MISO: Final = (
    ScriptedVisit(
        395,
        "manager",
        "Annual vaccination",
        "09:30",
        (weight(4.1), vaccination("FVRCP")),
        files=("vaccination",),
    ),
    ScriptedVisit(180, "manager", "Dental check", "14:00", (weight(4.3), labs(*LAB_PANEL)), files=("lab",)),
    ScriptedVisit(
        12,
        "second",
        "Sneezing",
        "15:00",
        (
            weight(4.2),
            diagnosis("Mild upper respiratory infection", ("Doxycycline tablets", "1 tablet once daily", 7)),
        ),
        unpaid=True,
    ),
)
