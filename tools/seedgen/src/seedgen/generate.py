import random
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

from seedgen.catalog import (
    ALLERGIES,
    BREEDS,
    CANCEL_REASONS,
    CHECKUP_REASONS,
    CONDITIONS,
    FIRST_NAMES,
    IMAGING_BY_REASON,
    LAB_TESTS,
    LAST_NAMES,
    NOTES,
    PET_NAMES,
    PROCEDURES,
    SPECIALTIES,
    SPECIES_WEIGHTS,
    VACCINES,
    VET_FIRST_NAMES,
    VET_LAST_NAMES,
    Condition,
    LabTest,
)

ANCHOR = date(2026, 11, 2)
HISTORY_DAYS = 730
EXISTING_HISTORY_END_DAYS = 60
FUTURE_START_DAYS = 1
FUTURE_END_DAYS = 35
RECENT_BOOKING_DAYS = 21
LAPSED_OWNER_SHARE = 0.12
LAPSED_MIN_DAYS = 380
LAPSED_MAX_DAYS = 700
GENERATED_ROW_BASE = 10_000_000
SLOT_STEP_MINUTES = 15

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
    new_owners: int


CLINIC_PLANS = (
    ClinicPlan("northPaws", "north-paws", "", "", "Europe/Berlin", WEEKDAY_HOURS, 2, 160),
    ClinicPlan("southTails", "south-tails", "", "", "America/New_York", OFFICE_HOURS, 2, 140),
    ClinicPlan(
        "canalStreet",
        "canal-street",
        "Canal Street Vets",
        "41 Prinsengracht",
        "Europe/Amsterdam",
        LONG_HOURS,
        3,
        100,
    ),
    ClinicPlan(
        "prairie",
        "prairie-animal",
        "Prairie Animal Clinic",
        "300 Lake Shore Drive",
        "America/Chicago",
        WEEKDAY_HOURS,
        3,
        90,
    ),
)

EXTRA_PETS_FOR_EXISTING_OWNERS = {
    "miaWalker": ("Pepper", "cat", "Domestic Shorthair", "female"),
    "noahReed": ("Kiwi", "bird", "Cockatiel", "male"),
}


@dataclass
class Ids:
    table_codes: dict[str, int]
    counters: dict[str, int] = field(default_factory=lambda: defaultdict(int))

    def next(self, table: str) -> str:
        self.counters[table] += 1
        row = GENERATED_ROW_BASE + self.counters[table]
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
    noise = rng.gauss(0, 0.012)
    decimals = 2 if pet.base_kg < 1 else 1
    return round(kg * (1 + noise), decimals)


@dataclass
class Generator:
    manifest: dict[str, Any]
    seed: int = 20261102
    rng: random.Random = field(init=False)
    ids: Ids = field(init=False)
    schedule: Schedule = field(default_factory=Schedule)
    output: dict[str, list[dict[str, Any]]] = field(default_factory=lambda: defaultdict(list))
    vets_by_clinic: dict[str, list[Vet]] = field(default_factory=lambda: defaultdict(list))
    used_emails: set[str] = field(default_factory=set)
    microchips: int = 0

    def __post_init__(self) -> None:
        self.rng = random.Random(self.seed)
        self.clinical_rng = random.Random(self.seed + 1)
        codes = {table: table_code(self.manifest, table) for table in ("clinics", "users", "owners", "pets")}
        codes["records"] = table_code(self.manifest, "records")
        codes["appointments"] = table_code(self.manifest, "appointments")
        self.ids = Ids(codes)
        for user in self.manifest["users"].values():
            self.used_emails.add(user["email"])

    def clinic_id(self, plan: ClinicPlan) -> str:
        existing = self.manifest["clinics"].get(plan.key)
        if existing is not None:
            return str(existing["id"])
        return self.new_clinic_ids[plan.key]

    def run(self) -> dict[str, Any]:
        self.new_clinic_ids: dict[str, str] = {}
        managers: list[str] = []
        for plan in CLINIC_PLANS:
            if plan.key not in self.manifest["clinics"]:
                clinic_id = self.ids.next("clinics")
                self.new_clinic_ids[plan.key] = clinic_id
                self.output["clinics"].append(
                    {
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
                )
        for key, user in self.manifest["users"].items():
            if user["role"] == "vet":
                self.vets_by_clinic[user["clinic"]].append(Vet(user["id"], user["clinic"]))
                if key in ("anaNovak", "weiChen"):
                    managers.append(user["id"])
        existing_vets = {clinic: list(vets) for clinic, vets in self.vets_by_clinic.items()}
        for plan in CLINIC_PLANS:
            for index in range(plan.new_vets):
                vet = self.add_vet(plan, is_manager=plan.key not in self.manifest["clinics"] and index == 0)
                if plan.key not in self.manifest["clinics"] and index == 0:
                    managers.append(vet.id)
        self.add_existing_pet_histories(existing_vets)
        for plan in CLINIC_PLANS:
            for _ in range(plan.new_owners):
                self.add_owner(plan, self.vets_by_clinic[plan.key])
        return {
            "anchor": ANCHOR.isoformat(),
            "managers": managers,
            **{key: rows for key, rows in self.output.items()},
        }

    def unique_email(self, local: str, domain: str) -> str:
        candidate = f"{local}@{domain}"
        suffix = 2
        while candidate in self.used_emails:
            candidate = f"{local}{suffix}@{domain}"
            suffix += 1
        self.used_emails.add(candidate)
        return candidate

    def add_vet(self, plan: ClinicPlan, is_manager: bool) -> Vet:
        first = self.rng.choice(VET_FIRST_NAMES)
        last = self.rng.choice(VET_LAST_NAMES)
        vet = Vet(self.ids.next("users"), plan.key)
        self.vets_by_clinic[plan.key].append(vet)
        specialties = sorted({"general", *self.rng.sample(SPECIALTIES, self.rng.randint(0, 2))})
        self.output["vets"].append(
            {
                "id": vet.id,
                "clinicId": self.clinic_id(plan),
                "email": self.unique_email(f"{first}.{last}".lower(), EMAIL_DOMAIN),
                "displayName": f"Dr. {first} {last}",
                "specialties": specialties,
                "isManager": is_manager,
            }
        )
        return vet

    def phone_number(self) -> str:
        country = self.rng.choice(("49", "1", "31", "44"))
        return f"+{country} {self.rng.randint(100, 999)} {self.rng.randint(1_000_000, 9_999_999)}"

    def next_microchip(self) -> str:
        self.microchips += 1
        return f"9851120{10_000_000 + self.microchips:08d}"

    def add_owner(self, plan: ClinicPlan, vets: list[Vet]) -> None:
        first = self.rng.choice(FIRST_NAMES)
        last = self.rng.choice(LAST_NAMES)
        user_id = self.ids.next("users")
        owner_id = self.ids.next("owners")
        self.output["owners"].append(
            {
                "userId": user_id,
                "ownerId": owner_id,
                "clinicId": self.clinic_id(plan),
                "email": self.unique_email(f"{first}.{last}".lower(), EMAIL_DOMAIN),
                "displayName": f"{first} {last}",
                "phone": self.phone_number(),
            }
        )
        reliability = self.rng.betavariate(8, 1.2)
        lapsed = self.rng.random() < LAPSED_OWNER_SHARE
        history_to = (
            ANCHOR - timedelta(days=self.rng.randint(LAPSED_MIN_DAYS, LAPSED_MAX_DAYS))
            if lapsed
            else ANCHOR - timedelta(days=1)
        )
        for _ in range(pick_count(self.rng)):
            species = pick_weighted(self.rng, SPECIES_WEIGHTS)
            breed, low, high = self.rng.choice(BREEDS[species])
            pet = self.add_pet(
                owner_id=owner_id,
                owner_user_id=user_id,
                clinic_key=plan.key,
                name=self.rng.choice(PET_NAMES),
                species=species,
                breed=breed,
                sex=self.rng.choice(("male", "female")),
                base_kg=self.rng.uniform(low, high),
                reliability=reliability,
                vets=vets,
                history_to=history_to,
            )
            self.add_history(pet, vets)
            if lapsed:
                continue
            if self.rng.random() < 0.45:
                self.add_future_visit(pet, vets)
            if self.rng.random() < 0.1:
                self.add_future_visit(pet, vets)

    def add_pet(
        self,
        *,
        owner_id: str,
        owner_user_id: str,
        clinic_key: str,
        name: str,
        species: str,
        breed: str,
        sex: str,
        base_kg: float,
        reliability: float,
        vets: list[Vet],
        history_to: date,
        pet_id: str | None = None,
    ) -> PetState:
        birth = ANCHOR - timedelta(days=self.rng.randint(540, 14 * 365))
        history_from = max(ANCHOR - timedelta(days=HISTORY_DAYS), birth + timedelta(days=365))
        pet = PetState(
            id=pet_id or self.ids.next("pets"),
            clinic_key=clinic_key,
            owner_user_id=owner_user_id,
            owner_reliability=reliability,
            species=species,
            base_kg=base_kg,
            monthly_trend=self.rng.gauss(0, 0.004),
            late_gain=self.rng.random() < 0.08,
            preferred_vet=self.rng.choice(vets),
            history_from=history_from,
            history_to=history_to,
        )
        if pet_id is None or name:
            self.output["pets"].append(
                {
                    "id": pet.id,
                    "ownerId": owner_id,
                    "clinicId": self.clinic_id(plan_for(clinic_key)),
                    "name": name,
                    "species": species,
                    "breed": breed,
                    "sex": sex,
                    "birthDate": birth.isoformat(),
                    "neutered": self.rng.random() < 0.65,
                    "microchip": self.next_microchip() if species in ("dog", "cat") else None,
                }
            )
        return pet

    def add_existing_pet_histories(self, existing_vets: dict[str, list[Vet]]) -> None:
        reliable = 0.95
        for key, pet in self.manifest["pets"].items():
            owner_user = self.manifest["users"][self.manifest["owners"][pet["owner"]]["user"]]["id"]
            species, breed, kg = EXISTING_PETS[key]
            state = self.add_pet(
                owner_id="",
                owner_user_id=owner_user,
                clinic_key=pet["clinic"],
                name="",
                species=species,
                breed=breed,
                sex="",
                base_kg=kg,
                reliability=reliable,
                vets=existing_vets[pet["clinic"]],
                history_to=ANCHOR - timedelta(days=EXISTING_HISTORY_END_DAYS),
                pet_id=pet["id"],
            )
            state.has_fixture_vaccinations = True
            self.add_history(state, existing_vets[pet["clinic"]])
        for owner_key, (name, species, breed, sex) in EXTRA_PETS_FOR_EXISTING_OWNERS.items():
            owner = self.manifest["owners"][owner_key]
            user = self.manifest["users"][owner["user"]]
            low, high = next((lo, hi) for b, lo, hi in BREEDS[species] if b == breed)
            state = self.add_pet(
                owner_id=owner["id"],
                owner_user_id=user["id"],
                clinic_key=user["clinic"],
                name=name,
                species=species,
                breed=breed,
                sex=sex,
                base_kg=(low + high) / 2,
                reliability=reliable,
                vets=existing_vets[user["clinic"]],
                history_to=ANCHOR - timedelta(days=EXISTING_HISTORY_END_DAYS),
            )
            self.add_history(state, existing_vets[user["clinic"]])

    def add_history(self, pet: PetState, vets: list[Vet]) -> None:
        day = pet.history_from + timedelta(days=self.rng.randint(0, 60))
        while day <= pet.history_to:
            visit = self.book(pet, vets, day, past=True)
            if visit is not None and visit["status"] == "completed":
                condition = visit.pop("_condition")
                follow_up = condition.follow_up_days if condition else None
                if follow_up is not None and self.rng.random() < 0.6:
                    follow_day = date.fromisoformat(visit["date"]) + timedelta(days=follow_up)
                    if follow_day <= pet.history_to:
                        self.book(pet, vets, follow_day, past=True, reason="Follow-up visit")
            elif visit is not None:
                visit.pop("_condition", None)
            day += timedelta(days=self.rng.randint(30, 100))

    def add_future_visit(self, pet: PetState, vets: list[Vet]) -> None:
        day = ANCHOR + timedelta(days=self.rng.randint(FUTURE_START_DAYS, FUTURE_END_DAYS))
        visit = self.book(pet, vets, day, past=False)
        if visit is not None:
            visit.pop("_condition", None)

    def booked_on(self, day: date, lead: int) -> date:
        booked = day - timedelta(days=lead)
        if booked < ANCHOR:
            return booked
        return ANCHOR - timedelta(days=self.rng.randint(1, RECENT_BOOKING_DAYS))

    def open_day(self, clinic_key: str, day: date) -> tuple[date, tuple[str, str]]:
        hours = plan_for(clinic_key).hours
        for _ in range(7):
            span = hours[weekday_key(day)]
            if span is not None:
                return day, span
            day += timedelta(days=1)
        raise ValueError(f"clinic {clinic_key} has no opening hours")

    def book(
        self, pet: PetState, vets: list[Vet], day: date, *, past: bool, reason: str | None = None
    ) -> dict[str, Any] | None:
        day, hours = self.open_day(pet.clinic_key, day)
        if past and day >= ANCHOR:
            return None
        preferred = pet.preferred_vet in vets and self.rng.random() < 0.7
        vet = pet.preferred_vet if preferred else self.rng.choice(vets)
        condition: Condition | None = None
        if reason is None:
            if self.rng.random() < 0.6:
                condition = self.rng.choice(CONDITIONS[pet.species])
                reason = condition.reason
                urgency = condition.urgency
            else:
                reason = self.rng.choice(CHECKUP_REASONS)
                urgency = "routine"
        else:
            urgency = "routine"
        minutes = 30 if condition is not None else self.rng.choice((15, 30))
        start = self.schedule.free_start(self.rng, vet.id, day, hours, minutes)
        if start is None:
            return None
        lead = lead_days_for(self.rng, urgency)
        booked = self.booked_on(day, lead)
        if past:
            roll = self.rng.random()
            if roll < 0.09:
                status = "cancelled"
            elif roll < 0.09 + no_show_probability(pet.owner_reliability, lead, start, day, urgency):
                status = "no_show"
            else:
                status = "completed"
        else:
            status = "requested" if self.rng.random() < 0.55 else "confirmed"
        appointment: dict[str, Any] = {
            "id": self.ids.next("appointments"),
            "petId": pet.id,
            "clinicId": self.clinic_id(plan_for(pet.clinic_key)),
            "vetUserId": vet.id,
            "date": day.isoformat(),
            "time": to_hhmm(start),
            "minutes": minutes,
            "status": status,
            "reason": reason,
            "urgency": urgency,
            "bookedDate": booked.isoformat(),
            "bookedTime": to_hhmm(self.rng.randint(7 * 60, 22 * 60)),
            "cancelReason": self.rng.choice(CANCEL_REASONS) if status == "cancelled" else None,
        }
        self.output["appointments"].append(appointment)
        if status == "completed":
            self.add_visit_records(pet, vet, day, start, condition)
        appointment["_condition"] = condition
        return appointment

    def record(
        self, pet: PetState, vet: Vet, day: date, minute: int, kind: str, data: dict[str, Any]
    ) -> None:
        self.output["records"].append(
            {
                "id": self.ids.next("records"),
                "petId": pet.id,
                "clinicId": self.clinic_id(plan_for(pet.clinic_key)),
                "authorUserId": vet.id,
                "kind": kind,
                "date": day.isoformat(),
                "time": to_hhmm(minute),
                "data": data,
            }
        )

    def add_visit_records(
        self, pet: PetState, vet: Vet, day: date, start: int, condition: Condition | None
    ) -> None:
        minute = start + self.rng.randint(5, 20)
        if pet.species in ("dog", "cat", "rabbit") or self.rng.random() < 0.5:
            self.record(pet, vet, day, minute, "weight", {"kg": weight_on(pet, day, self.rng)})
        if condition is not None and condition.diagnosis != "Healthy, no findings":
            visit: dict[str, Any] = {
                "diagnosis": condition.diagnosis,
                "medications": [
                    {
                        "name": m.name,
                        "dosage": m.dosage,
                        **({"durationDays": m.duration_days} if m.duration_days else {}),
                    }
                    for m in condition.medications
                ],
            }
            if condition.follow_up_days is not None:
                visit["followUpAt"] = (day + timedelta(days=condition.follow_up_days)).isoformat()
            self.record(pet, vet, day, minute + 1, "visit", visit)
        for vaccine in () if pet.has_fixture_vaccinations else VACCINES[pet.species]:
            due = pet.vaccines_due.get(vaccine)
            if due is None or due <= day + timedelta(days=30):
                next_due = day + timedelta(days=365)
                pet.vaccines_due[vaccine] = next_due
                self.record(
                    pet,
                    vet,
                    day,
                    minute + 2,
                    "vaccination",
                    {"vaccine": vaccine, "nextDueAt": next_due.isoformat()},
                )
        if self.rng.random() < 0.15:
            self.record(pet, vet, day, minute + 3, "note", {"text": self.rng.choice(NOTES)})
        self.add_clinical_records(pet, vet, day, minute + 4, condition)

    def add_clinical_records(
        self, pet: PetState, vet: Vet, day: date, minute: int, condition: Condition | None
    ) -> None:
        rng = self.clinical_rng
        if not pet.allergy_checked:
            pet.allergy_checked = True
            if rng.random() < 0.07:
                substance, reaction, severity = rng.choice(ALLERGIES)
                allergy = {"substance": substance, "reaction": reaction, "severity": severity}
                self.record(pet, vet, day, minute, "allergy", allergy)
        sick = condition is not None and condition.diagnosis != "Healthy, no findings"
        if sick and rng.random() < 0.3:
            for test in rng.sample(LAB_TESTS, 3):
                self.record(pet, vet, day, minute + 1, "lab", lab_result(test, rng))
        if condition is not None:
            for keyword, modality, region, findings in IMAGING_BY_REASON:
                if keyword.lower() in condition.reason.lower() and rng.random() < 0.6:
                    imaging = {"modality": modality, "region": region, "findings": findings}
                    self.record(pet, vet, day, minute + 2, "imaging", imaging)
        if rng.random() < 0.06:
            procedure = {"procedure": rng.choice(PROCEDURES[pet.species])}
            self.record(pet, vet, day, minute + 3, "procedure", procedure)


EXISTING_PETS = {
    "max": ("dog", "Labrador Retriever", 29.5),
    "luna": ("cat", "Domestic Shorthair", 4.1),
    "rocky": ("dog", "German Shepherd", 33.0),
    "biscuit": ("rabbit", "Holland Lop", 1.7),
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


def plan_for(clinic_key: str) -> ClinicPlan:
    return next(plan for plan in CLINIC_PLANS if plan.key == clinic_key)


def pick_count(rng: random.Random) -> int:
    roll = rng.random()
    if roll < 0.6:
        return 1
    if roll < 0.9:
        return 2
    return 3


def generate(manifest: dict[str, Any], seed: int = 20261102) -> dict[str, Any]:
    return Generator(manifest, seed).run()
