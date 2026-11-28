from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

from seedgen.catalog import BREEDS, FIRST_NAMES, LAST_NAMES, SPECIES_WEIGHTS
from seedgen.content import CHATS, SANDBOX_CAMPAIGN, SANDBOX_CHAT, THREADS
from seedgen.extras import Extras, Participants
from seedgen.fixed import SANDBOX_BISCUIT, SANDBOX_MISO
from seedgen.generate import Generator
from seedgen.people import DEMO_OWNER, MANAGER, SECOND_VET, UNRELIABLE_OWNER, Person
from seedgen.rules import (
    ANCHOR,
    EMAIL_DOMAIN,
    ClinicPlan,
    Hours,
    Ids,
    OwnerLink,
    OwnerState,
    PetSpec,
    PetState,
    Slot,
    Vet,
    clinic_row,
    person_name,
    pick_count,
    pick_weighted,
    to_minutes,
)

SANDBOX_COUNT = 10
SANDBOX_HISTORY_DAYS = 365
STEADY_PAST_SEED = 900
SANDBOX_PETS = 120
SANDBOX_EVERY_VET_DAYS = 1
SANDBOX_FUTURE_DAYS = 7
SANDBOX_THREADS = 3
SANDBOX_BISCUIT_THREAD = "Weight plan"
SANDBOX_TIMEZONE = "Europe/London"
DEMO_CHAT_MINUTES = 2 * 24 * 60 + 5 * 60
MISO_CHAT_MINUTES = 5 * 24 * 60
DAILY_HOURS: Hours = {
    **{day: ("08:00", "18:00") for day in ("mon", "tue", "wed", "thu", "fri", "sat")},
    "sun": ("10:00", "16:00"),
}
PEPPER_OUTCOMES = ("no_show", "completed", "no_show", "no_show", "completed", "no_show", "no_show")
BISCUIT_ANOMALY_KG = 13.8
SANDBOX_PHONE_COUNTRY = "44"


@dataclass
class SandboxPlans:
    unpaid: list[str] = field(default_factory=list)
    files: list[dict[str, str]] = field(default_factory=list)


SANDBOX_CLINICS = (
    ("Happy Paws Vets", "12 Bridge Street"),
    ("Furry Friends Vets", "48 Station Road"),
    ("Bright Tails Animal Hospital", "7 Market Street"),
    ("Kind Paws Veterinary Clinic", "31 Park Road"),
    ("Wagging Tails Veterinary Clinic", "5 Victoria Road"),
    ("Little Paws Vets", "64 Mill Road"),
    ("Evergreen Animal Hospital", "2 Northgate"),
    ("Sunny Paws Vets", "19 Albert Road"),
    ("Gentle Care Veterinary Clinic", "110 High Street"),
    ("Meadow Animal Hospital", "23 Queens Road"),
)
SANDBOX_NAMES = tuple(name for name, _ in SANDBOX_CLINICS)


def sandbox_plan(number: int) -> ClinicPlan:
    name, address = SANDBOX_CLINICS[number - 1]
    return ClinicPlan(
        f"sandbox{number:02d}",
        f"demo-{number:02d}",
        name,
        address,
        SANDBOX_TIMEZONE,
        DAILY_HOURS,
        0,
        0,
    )


@dataclass(frozen=True)
class SandboxVisit:
    day: date
    start: str
    status: str
    reason: str
    lead: int = 14
    urgency: str = "routine"


class SandboxBuilder:
    def __init__(self, manifest: dict[str, Any], seed: int, ids: Ids, number: int) -> None:
        self.number = number
        self.plan = sandbox_plan(number)
        self.gen = Generator(manifest, seed + 2)
        self.gen.ids = ids
        self.gen.phone_country = SANDBOX_PHONE_COUNTRY
        self.gen.plans = {self.plan.key: self.plan}
        self.gen.new_clinic_ids = {self.plan.key: ids.next("clinics")}
        self.clinic_id = self.gen.new_clinic_ids[self.plan.key]
        self.extras = Extras(self.gen)
        self.campaigns: dict[str, Any] = {}

    def email(self, person: Person) -> str:
        return f"{person.first}.{person.last}@clinic{self.number:02d}.{EMAIL_DOMAIN}".lower()

    def add_vet(self, person: Person, *, manager: bool, specialties: list[str]) -> Vet:
        vet = Vet(self.gen.ids.next("users"), self.plan.key)
        self.gen.vets_by_clinic[self.plan.key].append(vet)
        self.gen.output["vets"].append(
            {
                "id": vet.id,
                "clinicId": self.clinic_id,
                "email": self.email(person),
                "displayName": f"Dr. {person.first} {person.last}",
                "specialties": specialties,
                "isManager": manager,
            }
        )
        return vet

    def add_owner(self, person: Person) -> tuple[str, str]:
        user_id = self.gen.ids.next("users")
        owner_id = self.gen.ids.next("owners")
        self.gen.output["owners"].append(
            {
                "userId": user_id,
                "ownerId": owner_id,
                "clinicId": self.clinic_id,
                "email": self.email(person),
                "displayName": f"{person.first} {person.last}",
                "phone": self.gen.phone_number(),
            }
        )
        return user_id, owner_id

    def add_pet(
        self, owner: tuple[str, str], vets: list[Vet], spec: PetSpec, reliability: float = 0.95
    ) -> PetState:
        link = OwnerLink(owner[1], owner[0], self.plan.key, reliability, ANCHOR - timedelta(days=1))
        pet = self.gen.add_pet(link, spec, vets)
        pet.history_from = ANCHOR - timedelta(days=SANDBOX_HISTORY_DAYS)
        return pet

    def visit(self, pet: PetState, vet: Vet, visit: SandboxVisit) -> None:
        minute = to_minutes(visit.start)
        self.gen.schedule.busy[(vet.id, visit.day)].append((minute, minute + 30))
        self.gen.output["appointments"].append(
            {
                "id": self.gen.ids.next("appointments"),
                "petId": pet.id,
                "clinicId": self.clinic_id,
                "vetUserId": vet.id,
                "date": visit.day.isoformat(),
                "time": visit.start,
                "minutes": 30,
                "status": visit.status,
                "reason": visit.reason,
                "urgency": visit.urgency,
                "bookedDate": (visit.day - timedelta(days=visit.lead)).isoformat(),
                "bookedTime": "12:00",
                "cancelReason": None,
            }
        )

    def build(self) -> dict[str, str]:
        manager = self.add_vet(MANAGER, manager=True, specialties=["general", "surgery"])
        second = self.add_vet(SECOND_VET, manager=False, specialties=["dermatology", "general"])
        vets = [manager, second]
        by_role = {"manager": manager, "second": second}
        demo_owner = self.add_owner(DEMO_OWNER)
        biscuit = self.add_pet(demo_owner, vets, PetSpec("Biscuit", "dog", "Beagle", "male", 12.4))
        miso = self.add_pet(demo_owner, vets, PetSpec("Miso", "cat", "Domestic Shorthair", "female", 4.2))
        for pet, script in ((biscuit, SANDBOX_BISCUIT), (miso, SANDBOX_MISO)):
            for scripted in script:
                self.gen.bookings.book_scripted(pet, by_role[scripted.vet], scripted)
        self.visit(
            miso,
            manager,
            SandboxVisit(ANCHOR + timedelta(days=2), "10:30", "requested", "Booster vaccination", 1),
        )
        unreliable = self.add_owner(UNRELIABLE_OWNER)
        pepper = self.add_pet(
            unreliable, vets, PetSpec("Pepper", "dog", "Border Collie", "female", 18.5), 0.4
        )
        self.likely_no_show(pepper, manager)
        self.random_owners(vets, SANDBOX_PETS - 3)
        self.gen.histories.add_recent_activity(self.plan, SANDBOX_EVERY_VET_DAYS, SANDBOX_FUTURE_DAYS)
        self.extras.add_threads(self.plan, SANDBOX_THREADS)
        demo = OwnerState(demo_owner[0], demo_owner[1], DEMO_OWNER.first, self.plan.key, lapsed=False)
        thread = next(t for t in THREADS if t.subject == SANDBOX_BISCUIT_THREAD)
        self.extras.add_thread(self.plan, thread, Participants(demo, biscuit, manager.id))
        self.extras.add_chat(self.plan, demo, biscuit, SANDBOX_CHAT, DEMO_CHAT_MINUTES)
        vaccination_chat = next(c for c in CHATS if self.extras.fits(miso, c) and "vaccination" in c.question)
        self.extras.add_chat(self.plan, demo, miso, vaccination_chat, MISO_CHAT_MINUTES)
        self.campaigns = self.extras.sandbox_campaigns(self.plan, manager.id, SANDBOX_CAMPAIGN)
        return {
            "clinicId": self.clinic_id,
            "slug": self.plan.slug,
            "vetUserId": manager.id,
            "secondVetUserId": second.id,
            "ownerUserId": demo_owner[0],
            "threadPetId": miso.id,
            "anomalyPetId": biscuit.id,
        }

    def likely_no_show(self, pet: PetState, vet: Vet) -> None:
        for index, status in enumerate(PEPPER_OUTCOMES):
            day = ANCHOR - timedelta(days=SANDBOX_HISTORY_DAYS - 30 - index * 45)
            self.visit(pet, vet, SandboxVisit(day, "08:00", status, "Check-up", 35))
            if status == "completed":
                weight = {"kg": round(18.4 + index * 0.1, 1)}
                self.gen.charts.record(pet, vet, Slot(day, to_minutes("08:10")), "weight", weight)
        self.visit(
            pet, vet, SandboxVisit(ANCHOR + timedelta(days=1), "08:00", "confirmed", "Annual check-up", 60)
        )

    def random_owners(self, vets: list[Vet], pets: int) -> None:
        rng = self.gen.rng
        while pets > 0:
            name = person_name(rng, FIRST_NAMES, LAST_NAMES, self.gen.taken_names)
            self.gen.taken_names.add(name)
            first, last = name.split(" ")
            owner = self.add_owner(Person(first, last))
            state = OwnerState(owner[0], owner[1], first, self.plan.key, lapsed=False)
            self.gen.owners_by_clinic[self.plan.key].append(state)
            count = min(pick_count(rng), pets)
            pets -= count
            for _ in range(count):
                species = pick_weighted(rng, SPECIES_WEIGHTS)
                breed, low, high = rng.choice(BREEDS[species])
                spec = PetSpec(
                    name=self.gen.pet_name(self.plan.key),
                    species=species,
                    breed=breed,
                    sex=rng.choice(("male", "female")),
                    base_kg=rng.uniform(low, high),
                )
                pet = self.add_pet(owner, vets, spec)
                state.pets.append(pet)
                self.gen.histories.add_history(pet, vets)


def generate_sandboxes(
    manifest: dict[str, Any], seed: int, ids: Ids
) -> tuple[dict[str, Any], list[dict[str, Any]], SandboxPlans]:
    output: dict[str, list[dict[str, Any]]] = defaultdict(list)
    pool: list[dict[str, str]] = []
    campaigns: list[dict[str, Any]] = []
    plans = SandboxPlans()
    builders: list[SandboxBuilder] = []
    for number in range(1, SANDBOX_COUNT + 1):
        builder = SandboxBuilder(manifest, seed, ids, number)
        pool.append(builder.build())
        builders.append(builder)
    for builder in builders:
        builder.gen.histories.add_far_future(builder.plan, SANDBOX_FUTURE_DAYS, seed)
        builder.gen.histories.add_steady_past(builder.plan, seed + STEADY_PAST_SEED)
    for builder in builders:
        campaigns.append(builder.campaigns)
        plans.unpaid.extend(builder.gen.unpaid)
        plans.files.extend(builder.gen.files)
        output["clinics"].append(clinic_row(builder.clinic_id, builder.plan))
        for key, rows in builder.gen.output.items():
            output[key].extend(rows)
    return {"anchor": ANCHOR.isoformat(), "pool": pool, **output}, campaigns, plans
