from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

from seedgen.catalog import BREEDS, FIRST_NAMES, LAST_NAMES, SPECIES_WEIGHTS
from seedgen.content import CHATS, SANDBOX_CAMPAIGN, SANDBOX_CHAT, THREADS
from seedgen.extras import Extras, Participants
from seedgen.fixed import SANDBOX_BISCUIT, SANDBOX_MISO
from seedgen.generate import (
    ANCHOR,
    EMAIL_DOMAIN,
    ClinicPlan,
    Generator,
    Hours,
    Ids,
    OwnerState,
    PetState,
    Vet,
    clinic_row,
    person_name,
    pick_count,
    pick_weighted,
    to_minutes,
)
from seedgen.people import DEMO_OWNER, MANAGER, SECOND_VET, UNRELIABLE_OWNER, Person

SANDBOX_COUNT = 10
SANDBOX_HISTORY_DAYS = 365
SANDBOX_PETS = 13
SANDBOX_EVERY_VET_DAYS = 1
SANDBOX_FUTURE_DAYS = 7
SANDBOX_THREADS = 3
SANDBOX_BISCUIT_THREAD = "Weight plan"
SANDBOX_TIMEZONE = "Europe/London"
DEMO_CHAT_MINUTES = 2 * 24 * 60 + 5 * 60
MISO_CHAT_MINUTES = 5 * 24 * 60
DAILY_HOURS: Hours = {day: ("08:00", "18:00") for day in ("mon", "tue", "wed", "thu", "fri", "sat", "sun")}
PEPPER_OUTCOMES = ("no_show", "completed", "no_show", "no_show", "completed", "no_show", "no_show")
BISCUIT_ANOMALY_KG = 13.8


@dataclass
class SandboxPlans:
    unpaid: list[str] = field(default_factory=list)
    files: list[dict[str, str]] = field(default_factory=list)


SANDBOX_NAMES = (
    "Riverside Vets",
    "Willow Lane Vets",
    "Harbour Animal Clinic",
    "Maple Grove Vets",
    "Oakfield Pet Clinic",
    "Brookside Vets",
    "Hillcrest Animal Hospital",
    "Meadowview Vets",
    "Cedar Park Vets",
    "Lakeside Pet Care",
)


def sandbox_plan(number: int) -> ClinicPlan:
    return ClinicPlan(
        f"sandbox{number:02d}",
        f"demo-{number:02d}",
        SANDBOX_NAMES[number - 1],
        "12 River Lane",
        SANDBOX_TIMEZONE,
        DAILY_HOURS,
        0,
        0,
    )


class SandboxBuilder:
    def __init__(self, manifest: dict[str, Any], seed: int, ids: Ids, number: int) -> None:
        self.number = number
        self.plan = sandbox_plan(number)
        self.gen = Generator(manifest, seed + 2)
        self.gen.ids = ids
        self.gen.plans = {self.plan.key: self.plan}
        self.gen.new_clinic_ids = {self.plan.key: ids.next("clinics")}
        self.clinic_id = self.gen.new_clinic_ids[self.plan.key]
        self.extras = Extras(self.gen)
        self.campaigns: dict[str, Any] = {}

    def email(self, person: Person) -> str:
        return f"{person.first}.{person.last}+demo{self.number:02d}@{EMAIL_DOMAIN}".lower()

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
        self,
        owner: tuple[str, str],
        vets: list[Vet],
        *,
        name: str,
        species: str,
        breed: str,
        sex: str,
        base_kg: float,
        reliability: float = 0.95,
    ) -> PetState:
        pet = self.gen.add_pet(
            owner_id=owner[1],
            owner_user_id=owner[0],
            clinic_key=self.plan.key,
            name=name,
            species=species,
            breed=breed,
            sex=sex,
            base_kg=base_kg,
            reliability=reliability,
            vets=vets,
            history_to=ANCHOR - timedelta(days=1),
        )
        pet.history_from = ANCHOR - timedelta(days=SANDBOX_HISTORY_DAYS)
        return pet

    def visit(
        self,
        pet: PetState,
        vet: Vet,
        day: date,
        start: str,
        *,
        status: str,
        reason: str,
        lead: int = 14,
        urgency: str = "routine",
    ) -> None:
        minute = to_minutes(start)
        self.gen.schedule.busy[(vet.id, day)].append((minute, minute + 30))
        self.gen.output["appointments"].append(
            {
                "id": self.gen.ids.next("appointments"),
                "petId": pet.id,
                "clinicId": self.clinic_id,
                "vetUserId": vet.id,
                "date": day.isoformat(),
                "time": start,
                "minutes": 30,
                "status": status,
                "reason": reason,
                "urgency": urgency,
                "bookedDate": (day - timedelta(days=lead)).isoformat(),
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
        biscuit = self.add_pet(
            demo_owner, vets, name="Biscuit", species="dog", breed="Beagle", sex="male", base_kg=12.4
        )
        miso = self.add_pet(
            demo_owner,
            vets,
            name="Miso",
            species="cat",
            breed="Domestic Shorthair",
            sex="female",
            base_kg=4.2,
        )
        for pet, script in ((biscuit, SANDBOX_BISCUIT), (miso, SANDBOX_MISO)):
            for scripted in script:
                self.gen.book_scripted(pet, by_role[scripted.vet], scripted)
        self.visit(
            miso,
            manager,
            ANCHOR + timedelta(days=2),
            "10:30",
            status="requested",
            reason="Booster vaccination",
            lead=1,
        )
        unreliable = self.add_owner(UNRELIABLE_OWNER)
        pepper = self.add_pet(
            unreliable,
            vets,
            name="Pepper",
            species="dog",
            breed="Border Collie",
            sex="female",
            base_kg=18.5,
            reliability=0.4,
        )
        self.likely_no_show(pepper, manager)
        self.random_owners(vets, SANDBOX_PETS - 3)
        self.gen.add_recent_activity(self.plan, SANDBOX_EVERY_VET_DAYS, SANDBOX_FUTURE_DAYS)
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
            self.visit(pet, vet, day, "08:00", status=status, reason="Check-up", lead=35)
            if status == "completed":
                weight = {"kg": round(18.4 + index * 0.1, 1)}
                self.gen.record(pet, vet, day, to_minutes("08:10"), "weight", weight)
        self.visit(
            pet,
            vet,
            ANCHOR + timedelta(days=1),
            "08:00",
            status="confirmed",
            reason="Annual check-up",
            lead=60,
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
                pet = self.add_pet(
                    owner,
                    vets,
                    name=self.gen.pet_name(self.plan.key),
                    species=species,
                    breed=breed,
                    sex=rng.choice(("male", "female")),
                    base_kg=rng.uniform(low, high),
                )
                state.pets.append(pet)
                self.gen.add_history(pet, vets)


def generate_sandboxes(
    manifest: dict[str, Any], seed: int, ids: Ids
) -> tuple[dict[str, Any], list[dict[str, Any]], SandboxPlans]:
    output: dict[str, list[dict[str, Any]]] = defaultdict(list)
    pool: list[dict[str, str]] = []
    campaigns: list[dict[str, Any]] = []
    plans = SandboxPlans()
    for number in range(1, SANDBOX_COUNT + 1):
        builder = SandboxBuilder(manifest, seed, ids, number)
        pool.append(builder.build())
        campaigns.append(builder.campaigns)
        plans.unpaid.extend(builder.gen.unpaid)
        plans.files.extend(builder.gen.files)
        output["clinics"].append(clinic_row(builder.clinic_id, builder.plan))
        for key, rows in builder.gen.output.items():
            output[key].extend(rows)
    return {"anchor": ANCHOR.isoformat(), "pool": pool, **output}, campaigns, plans
