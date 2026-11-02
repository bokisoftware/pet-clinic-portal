from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

from seedgen.catalog import BREEDS, FIRST_NAMES, LAST_NAMES, PET_NAMES, SPECIES_WEIGHTS
from seedgen.generate import (
    ANCHOR,
    EMAIL_DOMAIN,
    ClinicPlan,
    Generator,
    Hours,
    Ids,
    PetState,
    Vet,
    pick_weighted,
    to_minutes,
)

SANDBOX_COUNT = 40
SANDBOX_HISTORY_DAYS = 365
SANDBOX_RANDOM_OWNERS = 3
SANDBOX_TIMEZONE = "Europe/London"
DAILY_HOURS: Hours = {day: ("08:00", "18:00") for day in ("mon", "tue", "wed", "thu", "fri", "sat", "sun")}
PEPPER_OUTCOMES = ("no_show", "completed", "no_show", "no_show", "completed", "no_show", "no_show")
BISCUIT_WEIGHTS = (12.3, 12.5, 12.4, 12.6, 12.4, 12.5)
BISCUIT_ANOMALY_KG = 13.8


@dataclass(frozen=True)
class Person:
    first: str
    last: str


MANAGER = Person("Maya", "Lindqvist")
SECOND_VET = Person("Tomas", "Ortega")
DEMO_OWNER = Person("Sam", "Rivera")
UNRELIABLE_OWNER = Person("Jordan", "Blake")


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
    "Northgate Vets",
    "Elm Street Vets",
    "Fox Hollow Vets",
    "Kingsbridge Vets",
    "Ashford Animal Clinic",
    "Bramble Vets",
    "Clover Hill Vets",
    "Seaview Vets",
    "Pinewood Vets",
    "Rosemary Lane Vets",
    "Stonebridge Vets",
    "Thistle Vets",
    "Wren Valley Vets",
    "Juniper Vets",
    "Bluebell Vets",
    "Orchard Road Vets",
    "Hazelmere Animal Clinic",
    "Kestrel Vets",
    "Linden Pet Clinic",
    "Moorfield Vets",
    "Nettlebed Vets",
    "Oak Hill Animal Hospital",
    "Primrose Vets",
    "Quayside Vets",
    "Redbrook Pet Care",
    "Saltmarsh Vets",
    "Tanglewood Vets",
    "Upton Animal Clinic",
    "Valley Road Vets",
    "Westbury Vets",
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

    def email(self, person: Person) -> str:
        return f"{person.first}.{person.last}+demo{self.number:02d}@{EMAIL_DOMAIN}".lower()

    def add_vet(self, person: Person, *, manager: bool, specialties: list[str]) -> Vet:
        vet = Vet(self.gen.ids.next("users"), self.plan.key)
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
        self.weight_anomaly(biscuit, manager)
        self.overdue_vaccination(miso, manager)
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
        self.random_owners(vets)
        return {
            "clinicId": self.clinic_id,
            "slug": self.plan.slug,
            "vetUserId": manager.id,
            "secondVetUserId": second.id,
            "ownerUserId": demo_owner[0],
            "threadPetId": miso.id,
            "anomalyPetId": biscuit.id,
        }

    def weight_anomaly(self, pet: PetState, vet: Vet) -> None:
        for index, kg in enumerate(BISCUIT_WEIGHTS):
            day = ANCHOR - timedelta(days=SANDBOX_HISTORY_DAYS - 20 - index * 58)
            self.visit(pet, vet, day, "10:00", status="completed", reason="Weight check")
            self.gen.record(pet, vet, day, to_minutes("10:10"), "weight", {"kg": kg})
        recent = ANCHOR - timedelta(days=3)
        self.visit(pet, vet, recent, "11:00", status="completed", reason="Weight check", lead=5)
        self.gen.record(pet, vet, recent, to_minutes("11:10"), "weight", {"kg": BISCUIT_ANOMALY_KG})
        note = {"text": "Owner reports a bigger appetite over the last month. Recheck weight in four weeks."}
        self.gen.record(pet, vet, recent, to_minutes("11:12"), "note", note)

    def overdue_vaccination(self, pet: PetState, vet: Vet) -> None:
        first = ANCHOR - timedelta(days=395)
        self.visit(pet, vet, first, "09:30", status="completed", reason="Annual vaccination")
        self.gen.record(pet, vet, first, to_minutes("09:40"), "weight", {"kg": 4.1})
        due = (ANCHOR - timedelta(days=30)).isoformat()
        vaccine = {"vaccine": "FVRCP", "nextDueAt": due}
        self.gen.record(pet, vet, first, to_minutes("09:42"), "vaccination", vaccine)
        checkup = ANCHOR - timedelta(days=180)
        self.visit(pet, vet, checkup, "14:00", status="completed", reason="Dental check")
        self.gen.record(pet, vet, checkup, to_minutes("14:10"), "weight", {"kg": 4.3})
        self.visit(
            pet,
            vet,
            ANCHOR + timedelta(days=2),
            "10:30",
            status="requested",
            reason="Booster vaccination",
            lead=1,
        )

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

    def random_owners(self, vets: list[Vet]) -> None:
        rng = self.gen.rng
        for _ in range(SANDBOX_RANDOM_OWNERS):
            person = Person(rng.choice(FIRST_NAMES), rng.choice(LAST_NAMES))
            owner = self.add_owner(person)
            species = pick_weighted(rng, SPECIES_WEIGHTS)
            breed, low, high = rng.choice(BREEDS[species])
            pet = self.add_pet(
                owner,
                vets,
                name=rng.choice(PET_NAMES),
                species=species,
                breed=breed,
                sex=rng.choice(("male", "female")),
                base_kg=rng.uniform(low, high),
            )
            self.gen.add_history(pet, vets)
            if rng.random() < 0.6:
                self.gen.add_future_visit(pet, vets)


def generate_sandboxes(manifest: dict[str, Any], seed: int, ids: Ids) -> dict[str, Any]:
    output: dict[str, list[dict[str, Any]]] = defaultdict(list)
    pool: list[dict[str, str]] = []
    for number in range(1, SANDBOX_COUNT + 1):
        builder = SandboxBuilder(manifest, seed, ids, number)
        pool.append(builder.build())
        output["clinics"].append(
            {
                "id": builder.clinic_id,
                "slug": builder.plan.slug,
                "name": builder.plan.name,
                "address": builder.plan.address,
                "timezone": builder.plan.timezone,
                "openingHours": {
                    day: None if span is None else {"open": span[0], "close": span[1]}
                    for day, span in builder.plan.hours.items()
                },
            }
        )
        for key, rows in builder.gen.output.items():
            output[key].extend(rows)
    return {"anchor": ANCHOR.isoformat(), "pool": pool, **output}
