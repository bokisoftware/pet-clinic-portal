import random
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import timedelta
from typing import Any

from seedgen.bookings import Bookings
from seedgen.catalog import (
    BREEDS,
    FIRST_NAMES,
    LAST_NAMES,
    RANDOM_PET_NAMES,
    SPECIALTIES,
    SPECIES_WEIGHTS,
    VET_FIRST_NAMES,
    VET_LAST_NAMES,
)
from seedgen.charts import Charts
from seedgen.fixed import FIXED_HISTORIES, FIXED_UNPAID_APPOINTMENTS
from seedgen.histories import Histories
from seedgen.rules import (
    ANCHOR,
    CLINIC_PLANS,
    EMAIL_DOMAIN,
    EXISTING_PETS,
    EXTRA_PETS_FOR_EXISTING_OWNERS,
    FIXED_MANAGERS,
    FUTURE_VISIT_SHARE,
    HISTORY_DAYS,
    LAPSED_EVERY,
    LAPSED_MAX_DAYS,
    LAPSED_MIN_DAYS,
    LAPSED_OWNER_INDEX,
    LAPSED_SPAN_DAYS,
    LAPSED_VISITS,
    LATE_GAIN_SHARE,
    NEUTERED_SHARE,
    PETS_PER_OWNER,
    ClinicPlan,
    Ids,
    OwnerLink,
    OwnerState,
    PetSpec,
    PetState,
    Schedule,
    Vet,
    breed_middle,
    clinic_row,
    fixed_names,
    person_name,
    pick_weighted,
    table_codes,
)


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
        self.charts = Charts(self)
        self.bookings = Bookings(self, self.charts)
        self.histories = Histories(self, self.bookings)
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

    def add_new_clinics(self) -> None:
        self.new_clinic_ids: dict[str, str] = {}
        for plan in CLINIC_PLANS:
            if plan.key not in self.manifest["clinics"]:
                clinic_id = self.ids.next("clinics")
                self.new_clinic_ids[plan.key] = clinic_id
                self.output["clinics"].append(clinic_row(clinic_id, plan))

    def add_staff(self) -> None:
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

    def run(self) -> dict[str, Any]:
        self.add_new_clinics()
        self.add_staff()
        self.add_fixed_histories()
        for plan in CLINIC_PLANS:
            fixed = sum(pet.clinic_key == plan.key for pet in self.fixture_pets.values())
            self.add_owners(plan, plan.pets - fixed)
        for plan in CLINIC_PLANS:
            self.histories.add_recent_activity(plan)
        for plan in CLINIC_PLANS:
            if plan.key not in self.manifest["clinics"]:
                self.histories.pick_unpaid(plan)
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

    phone_country: str | None = None

    def phone_number(self) -> str:
        drawn = self.rng.choice(("49", "1", "31", "44"))
        country = self.phone_country or drawn
        return f"+{country} {self.rng.randint(100, 999)} {self.rng.randint(1_000_000, 9_999_999)}"

    def next_microchip(self) -> str:
        self.microchips += 1
        return f"9851120{10_000_000 + self.microchips:08d}"

    def add_owners(self, plan: ClinicPlan, pets: int) -> None:
        index = 0
        while pets > 0:
            lapsed = index % LAPSED_EVERY == LAPSED_OWNER_INDEX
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
        link = OwnerLink(owner_id, user_id, plan.key, reliability, history_to)
        index = len(self.owners_by_clinic[plan.key]) - 1
        count = min(PETS_PER_OWNER[index % len(PETS_PER_OWNER)], max_pets)
        for _ in range(count):
            species = pick_weighted(self.rng, SPECIES_WEIGHTS)
            breed, low, high = self.rng.choice(BREEDS[species])
            pet = self.add_pet(
                link,
                PetSpec(
                    name=self.pet_name(plan.key),
                    species=species,
                    breed=breed,
                    sex=self.rng.choice(("male", "female")),
                    base_kg=self.rng.uniform(low, high),
                ),
                vets,
            )
            owner.pets.append(pet)
            if lapsed:
                pet.history_from = history_to - timedelta(days=LAPSED_SPAN_DAYS)
                self.histories.add_history(pet, vets, count=self.rng.randint(*LAPSED_VISITS))
                continue
            if species == "dog" and self.anomaly_pets[plan.key] == 0:
                self.histories.add_anomaly_history(pet, vets)
                continue
            self.histories.add_history(pet, vets)
            if self.rng.random() < FUTURE_VISIT_SHARE:
                self.histories.add_future_visit(pet, vets)
        return count

    def add_pet(
        self,
        owner: OwnerLink,
        spec: PetSpec,
        vets: list[Vet],
        *,
        pet_id: str | None = None,
        emit_row: bool = True,
    ) -> PetState:
        birth = ANCHOR - timedelta(days=self.rng.randint(540, 14 * 365))
        history_from = max(ANCHOR - timedelta(days=HISTORY_DAYS), birth + timedelta(days=365))
        pet = PetState(
            id=pet_id or self.ids.next("pets"),
            name=spec.name,
            clinic_key=owner.clinic_key,
            owner_user_id=owner.user_id,
            owner_reliability=owner.reliability,
            species=spec.species,
            base_kg=spec.base_kg,
            monthly_trend=self.rng.gauss(0, 0.004),
            late_gain=self.rng.random() < LATE_GAIN_SHARE,
            preferred_vet=self.rng.choice(vets),
            history_from=history_from,
            history_to=owner.history_to,
        )
        if emit_row:
            self.output["pets"].append(
                {
                    "id": pet.id,
                    "ownerId": owner.owner_id,
                    "clinicId": self.clinic_id(self.plan(owner.clinic_key)),
                    "name": spec.name,
                    "species": spec.species,
                    "breed": spec.breed,
                    "sex": spec.sex,
                    "birthDate": birth.isoformat(),
                    "neutered": self.rng.random() < NEUTERED_SHARE,
                    "microchip": self.next_microchip() if spec.species in ("dog", "cat") else None,
                }
            )
        return pet

    def pet_name(self, clinic_key: str) -> str:
        taken = self.pet_names[clinic_key]
        free = [name for name in RANDOM_PET_NAMES if name not in taken]
        name = self.rng.choice(free or list(RANDOM_PET_NAMES))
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
                OwnerLink(owner["id"], user["id"], user["clinic"], reliable, ANCHOR - timedelta(days=1)),
                PetSpec(name, species, breed, sex, kg),
                vets,
                pet_id=pet_id,
                emit_row=pet_id is None,
            )
            state.has_fixture_vaccinations = pet_id is not None
            self.fixture_pets[key] = state
            self.fixed_owner_of[key] = owner_key
            for visit in FIXED_HISTORIES[key]:
                self.bookings.book_scripted(state, self.manifest_vet(visit.vet), visit)
        for key in FIXED_UNPAID_APPOINTMENTS:
            self.unpaid.append(self.manifest["appointments"][key])
