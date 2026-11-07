from collections import defaultdict
from datetime import date, timedelta

from seedgen.bookings import Bookings
from seedgen.rules import (
    ANCHOR,
    ANOMALY_HISTORY_VISITS,
    ANOMALY_RECENT_DAYS,
    EVERY_VET_DAYS,
    FOLLOW_UP_SHARE,
    FUTURE_END_DAYS,
    FUTURE_START_DAYS,
    LATER_VISITS_PER_DAY,
    MAX_VISITS,
    MIN_VISITS,
    RECENT_FUTURE_DAYS,
    RECENT_PAST_DAYS,
    RECENT_VISITS_PER_DAY,
    UNPAID_PER_CLINIC,
    UNPAID_WINDOW_DAYS,
    ClinicPlan,
    PetState,
    Vet,
    World,
    weekday_key,
)


class Histories:
    def __init__(self, world: World, bookings: Bookings) -> None:
        self.world = world
        self.bookings = bookings

    def add_history(
        self, pet: PetState, vets: list[Vet], *, count: int | None = None, status: str | None = None
    ) -> None:
        span = (pet.history_to - pet.history_from).days
        if span < 1:
            return
        visits = count if count is not None else self.world.rng.randint(MIN_VISITS, MAX_VISITS)
        step = span / visits
        follow_ups = 0
        for index in range(visits):
            day = pet.history_from + timedelta(days=int(index * step + self.world.rng.random() * step))
            booking = self.bookings.book(pet, vets, day, past=True, status=status)
            if booking is None:
                continue
            visit, condition = booking
            follow_up = condition.follow_up_days if condition else None
            if (
                visit["status"] != "completed"
                or follow_up is None
                or self.world.rng.random() >= FOLLOW_UP_SHARE
            ):
                continue
            follow_day = date.fromisoformat(visit["date"]) + timedelta(days=follow_up)
            if follow_day <= pet.history_to and visits + follow_ups < MAX_VISITS:
                follow_ups += 1
                self.bookings.book(pet, vets, follow_day, past=True, reason="Follow-up visit", status=status)

    def add_anomaly_history(self, pet: PetState, vets: list[Vet]) -> None:
        pet.monthly_trend = 0.0
        pet.late_gain = False
        recent = ANCHOR - timedelta(days=self.world.rng.randint(*ANOMALY_RECENT_DAYS))
        pet.history_to = recent - timedelta(days=30)
        self.add_history(pet, vets, count=ANOMALY_HISTORY_VISITS, status="completed")
        pet.history_to = ANCHOR - timedelta(days=1)
        pet.anomaly_from = recent
        while (
            self.bookings.book(pet, vets, recent, past=True, reason="Weight check", status="completed")
            is None
        ):
            recent -= timedelta(days=1)
            pet.anomaly_from = recent
        self.world.anomaly_pets[pet.clinic_key] += 1

    def add_future_visit(self, pet: PetState, vets: list[Vet]) -> None:
        day = ANCHOR + timedelta(days=self.world.rng.randint(FUTURE_START_DAYS, FUTURE_END_DAYS))
        self.bookings.book(pet, vets, day, past=False)

    def add_recent_activity(
        self, plan: ClinicPlan, every_vet_days: int = EVERY_VET_DAYS, future_days: int = RECENT_FUTURE_DAYS
    ) -> None:
        pets = [
            pet
            for owner in self.world.owners_by_clinic[plan.key]
            if not owner.lapsed
            for pet in owner.pets
            if pet.anomaly_from is None
        ]
        vets = self.world.vets_by_clinic[plan.key]
        booked: dict[str, int] = defaultdict(int)

        seen: dict[tuple[str, str], int] = defaultdict(int)
        for row in self.world.output["appointments"]:
            seen[(row["petId"], row["vetUserId"])] += 1

        def least_booked(count: int, vet: Vet | None = None) -> list[PetState]:
            shuffled = self.world.rng.sample(pets, len(pets))
            chosen = sorted(shuffled, key=lambda pet: (booked[pet.id], seen[(pet.id, vet.id)] if vet else 0))[
                :count
            ]
            for pet in chosen:
                booked[pet.id] += 1
            return chosen

        def new_face(pet: PetState) -> Vet:
            vet = min(
                self.world.rng.sample(vets, len(vets)), key=lambda candidate: seen[(pet.id, candidate.id)]
            )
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
                        self.bookings.book(pet, [vet], day, past=False)
                continue
            per_day = LATER_VISITS_PER_DAY if offset >= EVERY_VET_DAYS else RECENT_VISITS_PER_DAY
            for pet in least_booked(self.world.rng.randint(*per_day)):
                self.bookings.book(pet, [new_face(pet)], day, past=offset < 0)

    def pick_unpaid(self, plan: ClinicPlan) -> None:
        clinic_id = self.world.clinic_id(plan)
        low, high = UNPAID_WINDOW_DAYS
        candidates = [
            row["id"]
            for row in self.world.output["appointments"]
            if row["clinicId"] == clinic_id
            and row["status"] == "completed"
            and low <= (ANCHOR - date.fromisoformat(row["date"])).days <= high
        ]
        count = min(len(candidates), self.world.rng.randint(*UNPAID_PER_CLINIC))
        self.world.unpaid.extend(self.world.rng.sample(candidates, count))
