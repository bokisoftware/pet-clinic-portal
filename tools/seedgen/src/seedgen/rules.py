import random
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any, Protocol

from seedgen.catalog import (
    BREEDS,
    LAB_TESTS,
    Condition,
    LabTest,
)
from seedgen.people import SANDBOX_PEOPLE

ANCHOR = date(2026, 11, 2)
HISTORY_DAYS = 365
MIN_VISITS = 2
MAX_VISITS = 4
FOLLOW_UP_SHARE = 0.4
PREFERRED_VET_SHARE = 0.3
FUTURE_START_DAYS = 1
FUTURE_END_DAYS = 35
FUTURE_VISIT_SHARE = 0.3
RECENT_PAST_DAYS = 7
RECENT_FUTURE_DAYS = 14
FAR_FUTURE_DAYS = 92
FAR_VISITS_PER_DAY = (1, 2)
FAR_CONFIRMED_SHARE = 0.9
RECENT_VISITS_PER_DAY = (1, 2)
LATER_VISITS_PER_DAY = (0, 1)
EVERY_VET_DAYS = 7
RECENT_BOOKING_DAYS = 21
EARLY_BOOKING_DAYS = 84
SOON_DAYS = 14
STEADY_PAST_DAYS = 200
LAPSED_OWNER_INDEX = 1
LAPSED_EVERY = 9
PETS_PER_OWNER = (2, 1, 2, 3, 1, 2, 2, 1)
UNPAID_WINDOW_DAYS = (8, 20)
UNPAID_PER_CLINIC = (1, 2)
LAPSED_MIN_DAYS = 400
LAPSED_MAX_DAYS = 640
LAPSED_SPAN_DAYS = 240
LAPSED_VISITS = (1, 2)
ANOMALY_FACTOR = 1.12
ANOMALY_HISTORY_VISITS = 3
ANOMALY_RECENT_DAYS = (4, 12)
GENERATED_ROW_BASE = 10_000_000
ROW_BASES = {"conversations": 20_000_000}
EXTRA_TABLE_CODES = {"conversations": 9, "assistantChats": 10}
SLOT_STEP_MINUTES = 15
CANCEL_SHARE = 0.09
CONDITION_VISIT_SHARE = 0.6
REQUESTED_SHARE = 0.55
WEIGHED_OTHER_SPECIES_SHARE = 0.5
NOTE_SHARE = 0.15
ALLERGY_SHARE = 0.07
LAB_SHARE = 0.3
IMAGING_SHARE = 0.6
PROCEDURE_SHARE = 0.06
LATE_GAIN_SHARE = 0.08
NEUTERED_SHARE = 0.65
ONE_PET_SHARE = 0.4
UP_TO_TWO_PETS_SHARE = 0.85
SATURDAY = 5

Hours = dict[str, tuple[str, str] | None]
WEEKDAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")

WEEKDAY_HOURS: Hours = {
    "mon": ("08:00", "18:00"),
    "tue": ("08:00", "18:00"),
    "wed": ("08:00", "18:00"),
    "thu": ("08:00", "18:00"),
    "fri": ("08:00", "18:00"),
    "sat": ("09:00", "13:00"),
    "sun": None,
}
OFFICE_HOURS: Hours = {
    "mon": ("09:00", "17:00"),
    "tue": ("09:00", "17:00"),
    "wed": ("09:00", "17:00"),
    "thu": ("09:00", "17:00"),
    "fri": ("09:00", "17:00"),
    "sat": None,
    "sun": None,
}
LONG_HOURS: Hours = {
    "mon": ("07:30", "19:00"),
    "tue": ("07:30", "19:00"),
    "wed": ("07:30", "19:00"),
    "thu": ("07:30", "19:00"),
    "fri": ("07:30", "17:00"),
    "sat": ("08:00", "12:00"),
    "sun": None,
}

EMAIL_DOMAIN = "test.com"


@dataclass(frozen=True)
class ClinicPlan:
    key: str
    slug: str
    name: str
    address: str
    timezone: str
    hours: Hours
    new_vets: int
    pets: int
    threads: int = 0


CLINIC_PLANS = (
    ClinicPlan("northPaws", "north-paws", "", "", "Europe/Berlin", WEEKDAY_HOURS, 0, 100, 3),
    ClinicPlan("southTails", "south-tails", "", "", "America/New_York", OFFICE_HOURS, 0, 100, 3),
    ClinicPlan(
        "canalStreet",
        "canal-street",
        "Canal Street Vets",
        "41 Prinsengracht",
        "Europe/Amsterdam",
        LONG_HOURS,
        2,
        100,
        5,
    ),
    ClinicPlan(
        "prairie",
        "prairie-animal",
        "Prairie Animal Clinic",
        "300 Lake Shore Drive",
        "America/Chicago",
        WEEKDAY_HOURS,
        2,
        100,
        5,
    ),
)

FIXED_MANAGERS = {"northPaws": "annJames", "southTails": "williamClark"}

EXTRA_PETS_FOR_EXISTING_OWNERS = {
    "pepper": ("miaWalker", "Pepper", "cat", "Domestic Shorthair", "female"),
    "kiwi": ("noahReed", "Kiwi", "bird", "Cockatiel", "male"),
}
LAB_TESTS_BY_NAME = {test.name: test for test in LAB_TESTS}


@dataclass
class Ids:
    table_codes: dict[str, int]
    counters: dict[str, int] = field(default_factory=lambda: defaultdict(int))

    def next(self, table: str) -> str:
        self.counters[table] += 1
        row = ROW_BASES.get(table, GENERATED_ROW_BASE) + self.counters[table]
        return f"00000000-0000-4000-8000-{self.table_codes[table]:04d}{row:08d}"


@dataclass
class Schedule:
    busy: dict[tuple[str, date], list[tuple[int, int]]] = field(default_factory=lambda: defaultdict(list))

    def free_start(
        self, rng: random.Random, vet_id: str, day: date, hours: tuple[str, str], minutes: int
    ) -> int | None:
        open_minute = to_minutes(hours[0])
        close_minute = to_minutes(hours[1])
        starts = list(range(open_minute, close_minute - minutes + 1, SLOT_STEP_MINUTES))
        rng.shuffle(starts)
        taken = self.busy[(vet_id, day)]
        for start in starts:
            if all(start + minutes <= begin or start >= end for begin, end in taken):
                taken.append((start, start + minutes))
                return start
        return None


@dataclass(frozen=True)
class Vet:
    id: str
    clinic_key: str


@dataclass
class PetState:
    id: str
    name: str
    clinic_key: str
    owner_user_id: str
    owner_reliability: float
    species: str
    base_kg: float
    monthly_trend: float
    late_gain: bool
    preferred_vet: Vet
    history_from: date
    history_to: date
    vaccines_due: dict[str, date] = field(default_factory=dict)
    has_fixture_vaccinations: bool = False
    allergy_checked: bool = False
    anomaly_from: date | None = None
    last_records: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class Slot:
    day: date
    minute: int


@dataclass(frozen=True)
class BookingAsk:
    past: bool
    reason: str | None = None
    status: str | None = None


@dataclass(frozen=True)
class PetSpec:
    name: str
    species: str
    breed: str
    sex: str
    base_kg: float


@dataclass(frozen=True)
class OwnerLink:
    owner_id: str
    user_id: str
    clinic_key: str
    reliability: float
    history_to: date


@dataclass
class OwnerState:
    user_id: str
    owner_id: str
    first_name: str
    clinic_key: str
    lapsed: bool
    pets: list[PetState] = field(default_factory=list)


Booking = tuple[dict[str, Any], Condition | None]


def to_minutes(hhmm: str) -> int:
    hours, minutes = hhmm.split(":")
    return int(hours) * 60 + int(minutes)


def to_hhmm(total: int) -> str:
    return f"{total // 60:02d}:{total % 60:02d}"


def weekday_key(day: date) -> str:
    return WEEKDAYS[day.weekday()]


def table_code(manifest: dict[str, Any], table: str) -> int:
    first_id: str = (
        next(iter(manifest[table].values()))["id"]
        if table in ("clinics", "users", "owners", "pets")
        else next(iter(manifest[table].values()))
    )
    return int(first_id.rsplit("-", maxsplit=1)[-1][:4])


def table_codes(manifest: dict[str, Any]) -> dict[str, int]:
    codes = {
        table: table_code(manifest, table)
        for table in ("clinics", "users", "owners", "pets", "records", "appointments")
    }
    return {**codes, **EXTRA_TABLE_CODES}


def pick_weighted(rng: random.Random, options: tuple[tuple[str, float], ...]) -> str:
    roll = rng.random() * sum(weight for _, weight in options)
    for value, weight in options:
        roll -= weight
        if roll <= 0:
            return value
    return options[-1][0]


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def no_show_probability(
    reliability: float, lead_days: int, start_minute: int, day: date, urgency: str
) -> float:
    probability = 0.02 + 0.3 * (1 - reliability) + 0.0025 * min(lead_days, 60)
    if start_minute < 9 * 60:
        probability += 0.03
    if day.weekday() == 0:
        probability += 0.02
    if urgency == "urgent":
        probability -= 0.03
    return clamp(probability, 0.01, 0.6)


def lead_days_for(rng: random.Random, urgency: str) -> int:
    if urgency == "urgent":
        return rng.randint(0, 1)
    if urgency == "soon":
        return rng.randint(1, 5)
    return rng.randint(3, 40)


def weight_on(pet: PetState, day: date, rng: random.Random) -> float:
    months = (day - pet.history_from).days / 30.4
    trend = pet.monthly_trend
    kg = pet.base_kg * (1 + trend * months)
    if pet.late_gain:
        late_months = max(0.0, (day - (pet.history_to - timedelta(days=150))).days / 30.4)
        kg *= 1 + 0.018 * late_months
    if pet.anomaly_from is not None and day >= pet.anomaly_from:
        kg *= ANOMALY_FACTOR
    noise = rng.gauss(0, 0.012)
    decimals = 2 if pet.base_kg < 1 else 1
    return round(kg * (1 + noise), decimals)


def person_name(rng: random.Random, firsts: tuple[str, ...], lasts: tuple[str, ...], taken: set[str]) -> str:
    while True:
        name = f"{rng.choice(firsts)} {rng.choice(lasts)}"
        if name not in taken:
            return name


def fixed_names(manifest: dict[str, Any]) -> set[str]:
    names = {user["displayName"].removeprefix("Dr. ") for user in manifest["users"].values()}
    return names | {f"{person.first} {person.last}" for person in SANDBOX_PEOPLE}


EXISTING_PETS = {
    "max": ("dog", "Labrador Retriever", 29.5),
    "luna": ("cat", "Domestic Shorthair", 4.1),
    "rocky": ("dog", "German Shepherd", 33.0),
    "biscuit": ("rabbit", "Holland Lop", 1.7),
}


def clinic_row(clinic_id: str, plan: ClinicPlan) -> dict[str, Any]:
    return {
        "id": clinic_id,
        "slug": plan.slug,
        "name": plan.name,
        "address": plan.address,
        "timezone": plan.timezone,
        "openingHours": {
            day: None if span is None else {"open": span[0], "close": span[1]}
            for day, span in plan.hours.items()
        },
    }


def lab_result(test: LabTest, rng: random.Random) -> dict[str, str]:
    middle = (test.low + test.high) / 2
    value = rng.gauss(middle, (test.high - test.low) / 3)
    value = max(value, 0.0)
    flag = "low" if value < test.low else "high" if value > test.high else "normal"
    return {
        "test": test.name,
        "result": f"{value:.{test.decimals}f}",
        "unit": test.unit,
        "referenceRange": f"{test.low:g}-{test.high:g}",
        "flag": flag,
    }


def weekday_on_or_before(day: date) -> date:
    while day.weekday() >= SATURDAY:
        day -= timedelta(days=1)
    return day


def breed_middle(species: str, breed: str) -> float:
    low, high = next((lo, hi) for name, lo, hi in BREEDS[species] if name == breed)
    return (low + high) / 2


def pick_count(rng: random.Random) -> int:
    roll = rng.random()
    if roll < ONE_PET_SHARE:
        return 1
    if roll < UP_TO_TWO_PETS_SHARE:
        return 2
    return 3


class World(Protocol):
    rng: random.Random
    clinical_rng: random.Random
    ids: Ids
    schedule: Schedule
    output: dict[str, list[dict[str, Any]]]
    unpaid: list[str]
    files: list[dict[str, str]]
    anomaly_pets: dict[str, int]
    owners_by_clinic: dict[str, list[OwnerState]]
    vets_by_clinic: dict[str, list[Vet]]

    def plan(self, clinic_key: str) -> ClinicPlan: ...

    def clinic_id(self, plan: ClinicPlan) -> str: ...
