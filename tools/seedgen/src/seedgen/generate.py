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
    PROCEDURES,
    RANDOM_PET_NAMES,
    SPECIALTIES,
    SPECIES_WEIGHTS,
    VACCINES,
    VET_FIRST_NAMES,
    VET_LAST_NAMES,
    Condition,
    LabTest,
)
from seedgen.fixed import FIXED_HISTORIES, FIXED_UNPAID_APPOINTMENTS, RecordSpec, ScriptedVisit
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
RECENT_VISITS_PER_DAY = (1, 2)
LATER_VISITS_PER_DAY = (0, 1)
EVERY_VET_DAYS = 7
RECENT_BOOKING_DAYS = 21
LAPSED_OWNER_INDEX = 1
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
    ClinicPlan("northPaws", "north-paws", "", "", "Europe/Berlin", WEEKDAY_HOURS, 0, 14, 3),
    ClinicPlan("southTails", "south-tails", "", "", "America/New_York", OFFICE_HOURS, 0, 14, 3),
    ClinicPlan(
        "canalStreet",
        "canal-street",
        "Canal Street Vets",
        "41 Prinsengracht",
        "Europe/Amsterdam",
        LONG_HOURS,
        2,
        14,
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
        14,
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


@dataclass
class Generator:
    manifest: dict[str, Any]
    seed: int = 20261102
    rng: random.Random = field(init=False)
    ids: Ids = field(init=False)
    schedule: Schedule = field(default_factory=Schedule)
    output: dict[str, list[dict[str, Any]]] = field(default_factory=lambda: defaultdict(list))
    vets_by_clinic: dict[str, list[Vet]] = field(default_factory=lambda: defaultdict(list))
    owners_by_clinic: dict[str, list[OwnerState]] = field(default_factory=lambda: defaultdict(list))
    managers_by_clinic: dict[str, str] = field(default_factory=dict)
    anomaly_pets: dict[str, int] = field(default_factory=lambda: defaultdict(int))
    used_emails: set[str] = field(default_factory=set)
    fixture_pets: dict[str, PetState] = field(default_factory=dict)
    fixed_owner_of: dict[str, str] = field(default_factory=dict)
    pet_names: dict[str, set[str]] = field(default_factory=lambda: defaultdict(set))
    unpaid: list[str] = field(default_factory=list)
    files: list[dict[str, str]] = field(default_factory=list)
    microchips: int = 0
    plans: dict[str, ClinicPlan] = field(default_factory=lambda: {plan.key: plan for plan in CLINIC_PLANS})

    def __post_init__(self) -> None:
        self.rng = random.Random(self.seed)
        self.clinical_rng = random.Random(self.seed + 1)
        self.ids = Ids(table_codes(self.manifest))
        self.taken_names = fixed_names(self.manifest)
        for user in self.manifest["users"].values():
            self.used_emails.add(user["email"])

    def plan(self, clinic_key: str) -> ClinicPlan:
        return self.plans[clinic_key]

    def clinic_id(self, plan: ClinicPlan) -> str:
        existing = self.manifest["clinics"].get(plan.key)
        if existing is not None:
            return str(existing["id"])
        return self.new_clinic_ids[plan.key]

    def clinic_name(self, plan: ClinicPlan) -> str:
        existing = self.manifest["clinics"].get(plan.key)
        return str(existing["name"]) if existing is not None else plan.name

    def run(self) -> dict[str, Any]:
        self.new_clinic_ids: dict[str, str] = {}
        for plan in CLINIC_PLANS:
            if plan.key not in self.manifest["clinics"]:
                clinic_id = self.ids.next("clinics")
                self.new_clinic_ids[plan.key] = clinic_id
                self.output["clinics"].append(clinic_row(clinic_id, plan))
        for user in self.manifest["users"].values():
            if user["role"] == "vet":
                self.vets_by_clinic[user["clinic"]].append(Vet(user["id"], user["clinic"]))
        for clinic_key, user_key in FIXED_MANAGERS.items():
            self.managers_by_clinic[clinic_key] = self.manifest["users"][user_key]["id"]
        for plan in CLINIC_PLANS:
            for index in range(plan.new_vets):
                is_manager = plan.key not in self.manifest["clinics"] and index == 0
                vet = self.add_vet(plan, is_manager=is_manager)
                if is_manager:
                    self.managers_by_clinic[plan.key] = vet.id
        self.add_fixed_histories()
        for plan in CLINIC_PLANS:
            fixed = sum(pet.clinic_key == plan.key for pet in self.fixture_pets.values())
            self.add_owners(plan, plan.pets - fixed)
        for plan in CLINIC_PLANS:
            self.add_recent_activity(plan)
        for plan in CLINIC_PLANS:
            if plan.key not in self.manifest["clinics"]:
                self.pick_unpaid(plan)
        return {
            "anchor": ANCHOR.isoformat(),
            "managers": [self.managers_by_clinic[plan.key] for plan in CLINIC_PLANS],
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
        name = person_name(self.rng, VET_FIRST_NAMES, VET_LAST_NAMES, self.taken_names)
        self.taken_names.add(name)
        vet = Vet(self.ids.next("users"), plan.key)
        self.vets_by_clinic[plan.key].append(vet)
        specialties = sorted({"general", *self.rng.sample(SPECIALTIES, self.rng.randint(0, 2))})
        self.output["vets"].append(
            {
                "id": vet.id,
                "clinicId": self.clinic_id(plan),
                "email": self.unique_email(name.replace(" ", ".").lower(), EMAIL_DOMAIN),
                "displayName": f"Dr. {name}",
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

    def add_owners(self, plan: ClinicPlan, pets: int) -> None:
        index = 0
        while pets > 0:
            lapsed = index == LAPSED_OWNER_INDEX
            pets -= self.add_owner(plan, self.vets_by_clinic[plan.key], pets, lapsed=lapsed)
            index += 1

    def add_owner(self, plan: ClinicPlan, vets: list[Vet], max_pets: int, *, lapsed: bool) -> int:
        name = person_name(self.rng, FIRST_NAMES, LAST_NAMES, self.taken_names)
        user_id = self.ids.next("users")
        owner_id = self.ids.next("owners")
        self.output["owners"].append(
            {
                "userId": user_id,
                "ownerId": owner_id,
                "clinicId": self.clinic_id(plan),
                "email": self.unique_email(name.replace(" ", ".").lower(), EMAIL_DOMAIN),
                "displayName": name,
                "phone": self.phone_number(),
            }
        )
        reliability = self.rng.betavariate(8, 1.2)
        owner = OwnerState(user_id, owner_id, name.split(" ")[0], plan.key, lapsed)
        self.owners_by_clinic[plan.key].append(owner)
        history_to = (
            ANCHOR - timedelta(days=self.rng.randint(LAPSED_MIN_DAYS, LAPSED_MAX_DAYS))
            if lapsed
            else ANCHOR - timedelta(days=1)
        )
        index = len(self.owners_by_clinic[plan.key]) - 1
        count = min(PETS_PER_OWNER[index % len(PETS_PER_OWNER)], max_pets)
        for _ in range(count):
            species = pick_weighted(self.rng, SPECIES_WEIGHTS)
            breed, low, high = self.rng.choice(BREEDS[species])
            pet = self.add_pet(
                owner_id=owner_id,
                owner_user_id=user_id,
                clinic_key=plan.key,
                name=self.pet_name(plan.key),
                species=species,
                breed=breed,
                sex=self.rng.choice(("male", "female")),
                base_kg=self.rng.uniform(low, high),
                reliability=reliability,
                vets=vets,
                history_to=history_to,
            )
            owner.pets.append(pet)
            if lapsed:
                pet.history_from = history_to - timedelta(days=LAPSED_SPAN_DAYS)
                self.add_history(pet, vets, count=self.rng.randint(*LAPSED_VISITS))
                continue
            if species == "dog" and self.anomaly_pets[plan.key] == 0:
                self.add_anomaly_history(pet, vets)
                continue
            self.add_history(pet, vets)
            if self.rng.random() < FUTURE_VISIT_SHARE:
                self.add_future_visit(pet, vets)
        return count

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
        emit_row: bool = True,
    ) -> PetState:
        birth = ANCHOR - timedelta(days=self.rng.randint(540, 14 * 365))
        history_from = max(ANCHOR - timedelta(days=HISTORY_DAYS), birth + timedelta(days=365))
        pet = PetState(
            id=pet_id or self.ids.next("pets"),
            name=name,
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
        if emit_row:
            self.output["pets"].append(
                {
                    "id": pet.id,
                    "ownerId": owner_id,
                    "clinicId": self.clinic_id(self.plan(clinic_key)),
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

    def pet_name(self, clinic_key: str) -> str:
        taken = self.pet_names[clinic_key]
        name = self.rng.choice([name for name in RANDOM_PET_NAMES if name not in taken])
        taken.add(name)
        return name

    def manifest_vet(self, key: str) -> Vet:
        user = self.manifest["users"][key]
        return Vet(user["id"], user["clinic"])

    def add_fixed_histories(self) -> None:
        reliable = 0.95
        pets: list[tuple[str, str, str, str, str, str, str | None]] = []
        for key, pet in self.manifest["pets"].items():
            species, breed, _ = EXISTING_PETS[key]
            pets.append((key, pet["owner"], pet["name"], species, breed, "", pet["id"]))
        for key, (owner_key, name, species, breed, sex) in EXTRA_PETS_FOR_EXISTING_OWNERS.items():
            pets.append((key, owner_key, name, species, breed, sex, None))
        for key, owner_key, name, species, breed, sex, pet_id in pets:
            owner = self.manifest["owners"][owner_key]
            user = self.manifest["users"][owner["user"]]
            vets = self.vets_by_clinic[user["clinic"]]
            kg = EXISTING_PETS[key][2] if key in EXISTING_PETS else breed_middle(species, breed)
            state = self.add_pet(
                owner_id=owner["id"],
                owner_user_id=user["id"],
                clinic_key=user["clinic"],
                name=name,
                species=species,
                breed=breed,
                sex=sex,
                base_kg=kg,
                reliability=reliable,
                vets=vets,
                history_to=ANCHOR - timedelta(days=1),
                pet_id=pet_id,
                emit_row=pet_id is None,
            )
            state.has_fixture_vaccinations = pet_id is not None
            self.fixture_pets[key] = state
            self.fixed_owner_of[key] = owner_key
            for visit in FIXED_HISTORIES[key]:
                self.book_scripted(state, self.manifest_vet(visit.vet), visit)
        for key in FIXED_UNPAID_APPOINTMENTS:
            self.unpaid.append(self.manifest["appointments"][key])

    def book_scripted(self, pet: PetState, vet: Vet, visit: ScriptedVisit) -> str:
        day = weekday_on_or_before(ANCHOR - timedelta(days=visit.days_ago))
        start = to_minutes(visit.time)
        taken = self.schedule.busy[(vet.id, day)]
        if any(start < end and begin < start + 30 for begin, end in taken):
            raise ValueError(f"scripted visit for {pet.name} on {day} overlaps another visit")
        taken.append((start, start + 30))
        appointment_id = self.ids.next("appointments")
        self.output["appointments"].append(
            {
                "id": appointment_id,
                "petId": pet.id,
                "clinicId": self.clinic_id(self.plan(pet.clinic_key)),
                "vetUserId": vet.id,
                "date": day.isoformat(),
                "time": visit.time,
                "minutes": 30,
                "status": "completed",
                "reason": visit.reason,
                "urgency": "routine",
                "bookedDate": (day - timedelta(days=14)).isoformat(),
                "bookedTime": "12:00",
                "cancelReason": None,
            }
        )
        for index, spec in enumerate(visit.records):
            self.scripted_record(pet, vet, day, start + 10 + index, spec)
        if visit.unpaid:
            self.unpaid.append(appointment_id)
        for kind in visit.files:
            self.files.append({"appointmentId": appointment_id, "kind": kind})
        return appointment_id

    def scripted_record(self, pet: PetState, vet: Vet, day: date, minute: int, spec: RecordSpec) -> None:
        if spec.kind == "weight":
            kg = spec.data.get("kg")
            self.record(pet, vet, day, minute, "weight", {"kg": kg or weight_on(pet, day, self.rng)})
        elif spec.kind == "lab":
            for name in spec.data["tests"]:
                result = lab_result(LAB_TESTS_BY_NAME[name], self.clinical_rng)
                self.record(pet, vet, day, minute, "lab", result)
        elif spec.kind == "vaccination":
            next_due = day + timedelta(days=365)
            pet.vaccines_due[spec.data["vaccine"]] = next_due
            data = {"vaccine": spec.data["vaccine"], "nextDueAt": next_due.isoformat()}
            self.record(pet, vet, day, minute, "vaccination", data)
        else:
            self.record(pet, vet, day, minute, spec.kind, dict(spec.data))

    def add_history(
        self, pet: PetState, vets: list[Vet], *, count: int | None = None, status: str | None = None
    ) -> None:
        span = (pet.history_to - pet.history_from).days
        if span < 1:
            return
        visits = count if count is not None else self.rng.randint(MIN_VISITS, MAX_VISITS)
        step = span / visits
        follow_ups = 0
        for index in range(visits):
            day = pet.history_from + timedelta(days=int(index * step + self.rng.random() * step))
            booking = self.book(pet, vets, day, past=True, status=status)
            if booking is None:
                continue
            visit, condition = booking
            follow_up = condition.follow_up_days if condition else None
            if visit["status"] != "completed" or follow_up is None or self.rng.random() >= FOLLOW_UP_SHARE:
                continue
            follow_day = date.fromisoformat(visit["date"]) + timedelta(days=follow_up)
            if follow_day <= pet.history_to and visits + follow_ups < MAX_VISITS:
                follow_ups += 1
                self.book(pet, vets, follow_day, past=True, reason="Follow-up visit", status=status)

    def add_anomaly_history(self, pet: PetState, vets: list[Vet]) -> None:
        pet.monthly_trend = 0.0
        pet.late_gain = False
        recent = ANCHOR - timedelta(days=self.rng.randint(*ANOMALY_RECENT_DAYS))
        pet.history_to = recent - timedelta(days=30)
        self.add_history(pet, vets, count=ANOMALY_HISTORY_VISITS, status="completed")
        pet.history_to = ANCHOR - timedelta(days=1)
        pet.anomaly_from = recent
        while self.book(pet, vets, recent, past=True, reason="Weight check", status="completed") is None:
            recent -= timedelta(days=1)
            pet.anomaly_from = recent
        self.anomaly_pets[pet.clinic_key] += 1

    def add_future_visit(self, pet: PetState, vets: list[Vet]) -> None:
        day = ANCHOR + timedelta(days=self.rng.randint(FUTURE_START_DAYS, FUTURE_END_DAYS))
        self.book(pet, vets, day, past=False)

    def add_recent_activity(
        self, plan: ClinicPlan, every_vet_days: int = EVERY_VET_DAYS, future_days: int = RECENT_FUTURE_DAYS
    ) -> None:
        pets = [
            pet
            for owner in self.owners_by_clinic[plan.key]
            if not owner.lapsed
            for pet in owner.pets
            if pet.anomaly_from is None
        ]
        vets = self.vets_by_clinic[plan.key]
        booked: dict[str, int] = defaultdict(int)

        seen: dict[tuple[str, str], int] = defaultdict(int)
        for row in self.output["appointments"]:
            seen[(row["petId"], row["vetUserId"])] += 1

        def least_booked(count: int, vet: Vet | None = None) -> list[PetState]:
            shuffled = self.rng.sample(pets, len(pets))
            chosen = sorted(shuffled, key=lambda pet: (booked[pet.id], seen[(pet.id, vet.id)] if vet else 0))[
                :count
            ]
            for pet in chosen:
                booked[pet.id] += 1
            return chosen

        def new_face(pet: PetState) -> Vet:
            vet = min(self.rng.sample(vets, len(vets)), key=lambda candidate: seen[(pet.id, candidate.id)])
            seen[(pet.id, vet.id)] += 1
            return vet

        for offset in range(-RECENT_PAST_DAYS, future_days):
            day = ANCHOR + timedelta(days=offset)
            if plan.hours[weekday_key(day)] is None:
                continue
            if 0 <= offset < every_vet_days:
                for vet in vets:
                    for pet in least_booked(1, vet):
                        seen[(pet.id, vet.id)] += 1
                        self.book(pet, [vet], day, past=False)
                continue
            per_day = LATER_VISITS_PER_DAY if offset >= EVERY_VET_DAYS else RECENT_VISITS_PER_DAY
            for pet in least_booked(self.rng.randint(*per_day)):
                self.book(pet, [new_face(pet)], day, past=offset < 0)

    def pick_unpaid(self, plan: ClinicPlan) -> None:
        clinic_id = self.clinic_id(plan)
        low, high = UNPAID_WINDOW_DAYS
        candidates = [
            row["id"]
            for row in self.output["appointments"]
            if row["clinicId"] == clinic_id
            and row["status"] == "completed"
            and low <= (ANCHOR - date.fromisoformat(row["date"])).days <= high
        ]
        count = min(len(candidates), self.rng.randint(*UNPAID_PER_CLINIC))
        self.unpaid.extend(self.rng.sample(candidates, count))

    def booked_on(self, day: date, lead: int) -> date:
        booked = day - timedelta(days=lead)
        if booked < ANCHOR:
            return booked
        return ANCHOR - timedelta(days=self.rng.randint(1, RECENT_BOOKING_DAYS))

    def open_day(self, clinic_key: str, day: date) -> tuple[date, tuple[str, str]]:
        hours = self.plan(clinic_key).hours
        for _ in range(7):
            span = hours[weekday_key(day)]
            if span is not None:
                return day, span
            day += timedelta(days=1)
        raise ValueError(f"clinic {clinic_key} has no opening hours")

    def past_status(self, pet: PetState, lead: int, start: int, day: date, urgency: str) -> str:
        roll = self.rng.random()
        if roll < 0.09:
            return "cancelled"
        if roll < 0.09 + no_show_probability(pet.owner_reliability, lead, start, day, urgency):
            return "no_show"
        return "completed"

    def book(
        self,
        pet: PetState,
        vets: list[Vet],
        day: date,
        *,
        past: bool,
        reason: str | None = None,
        status: str | None = None,
    ) -> Booking | None:
        day, hours = self.open_day(pet.clinic_key, day)
        if past and day >= ANCHOR:
            return None
        preferred = pet.preferred_vet in vets and self.rng.random() < PREFERRED_VET_SHARE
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
        if not past:
            status = "requested" if self.rng.random() < 0.55 else "confirmed"
        elif status is None:
            status = self.past_status(pet, lead, start, day, urgency)
        appointment: dict[str, Any] = {
            "id": self.ids.next("appointments"),
            "petId": pet.id,
            "clinicId": self.clinic_id(self.plan(pet.clinic_key)),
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
        return appointment, condition

    def record(self, pet: PetState, vet: Vet, day: date, minute: int, kind: str, data: dict[str, Any]) -> str:
        record_id = self.ids.next("records")
        self.output["records"].append(
            {
                "id": record_id,
                "petId": pet.id,
                "clinicId": self.clinic_id(self.plan(pet.clinic_key)),
                "authorUserId": vet.id,
                "kind": kind,
                "date": day.isoformat(),
                "time": to_hhmm(minute),
                "data": data,
            }
        )
        pet.last_records[kind] = record_id
        return record_id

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
    while day.weekday() >= 5:
        day -= timedelta(days=1)
    return day


def breed_middle(species: str, breed: str) -> float:
    low, high = next((lo, hi) for name, lo, hi in BREEDS[species] if name == breed)
    return (low + high) / 2


def pick_count(rng: random.Random) -> int:
    roll = rng.random()
    if roll < 0.4:
        return 1
    if roll < 0.85:
        return 2
    return 3
