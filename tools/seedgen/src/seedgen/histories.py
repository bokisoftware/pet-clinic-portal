from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from random import Random

from seedgen.bookings import Bookings
from seedgen.rules import (
    ANCHOR,
    ANOMALY_HISTORY_VISITS,
    ANOMALY_RECENT_DAYS,
    EVERY_VET_DAYS,
    FAR_CONFIRMED_SHARE,
    FAR_FUTURE_DAYS,
    FAR_VISITS_PER_DAY,
    FOLLOW_UP_SHARE,
    FUTURE_END_DAYS,
    FUTURE_START_DAYS,
    LATER_VISITS_PER_DAY,
    MAX_VISITS,
    MIN_VISITS,
    RECENT_FUTURE_DAYS,
    RECENT_PAST_DAYS,
    RECENT_VISITS_PER_DAY,
    STEADY_PAST_DAYS,
    UNPAID_PER_CLINIC,
    UNPAID_WINDOW_DAYS,
    BookingAsk,
    ClinicPlan,
    PetState,
    Vet,
    World,
    weekday_key,
)


@dataclass
class RecentPicker:
    world: World
    pets: list[PetState]
    vets: list[Vet]
    seen: dict[tuple[str, str], int]
    booked: dict[str, int] = field(default_factory=lambda: defaultdict(int))

    @classmethod
    def for_clinic(cls, world: World, plan: ClinicPlan) -> "RecentPicker":
        pets = [
            pet
            for owner in world.owners_by_clinic[plan.key]
            if not owner.lapsed
            for pet in owner.pets
            if pet.anomaly_from is None
        ]
        seen: dict[tuple[str, str], int] = defaultdict(int)
        for row in world.output["appointments"]:
            seen[(row["petId"], row["vetUserId"])] += 1
        return cls(world, pets, world.vets_by_clinic[plan.key], seen)

    def least_booked(self, count: int, vet: Vet | None = None) -> list[PetState]:
        shuffled = self.world.rng.sample(self.pets, len(self.pets))
        chosen = sorted(
            shuffled, key=lambda pet: (self.booked[pet.id], self.seen[(pet.id, vet.id)] if vet else 0)
        )[:count]
        for pet in chosen:
            self.booked[pet.id] += 1
        return chosen

    def new_face(self, pet: PetState) -> Vet:
        vet = min(
            self.world.rng.sample(self.vets, len(self.vets)),
            key=lambda candidate: self.seen[(pet.id, candidate.id)],
        )
        self.seen[(pet.id, vet.id)] += 1
        return vet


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
            booking = self.bookings.book(pet, vets, day, BookingAsk(past=True, status=status))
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
                self.bookings.book(pet, vets, follow_day, BookingAsk(True, "Follow-up visit", status))

    def add_anomaly_history(self, pet: PetState, vets: list[Vet]) -> None:
        pet.monthly_trend = 0.0
        pet.late_gain = False
        recent = ANCHOR - timedelta(days=self.world.rng.randint(*ANOMALY_RECENT_DAYS))
        pet.history_to = recent - timedelta(days=30)
        self.add_history(pet, vets, count=ANOMALY_HISTORY_VISITS, status="completed")
        pet.history_to = ANCHOR - timedelta(days=1)
        pet.anomaly_from = recent
        while self.bookings.book(pet, vets, recent, BookingAsk(True, "Weight check", "completed")) is None:
            recent -= timedelta(days=1)
            pet.anomaly_from = recent
        self.world.anomaly_pets[pet.clinic_key] += 1

    def add_future_visit(self, pet: PetState, vets: list[Vet]) -> None:
        day = ANCHOR + timedelta(days=self.world.rng.randint(FUTURE_START_DAYS, FUTURE_END_DAYS))
        self.bookings.book(pet, vets, day, BookingAsk(past=False))

    def add_recent_activity(
        self, plan: ClinicPlan, every_vet_days: int = EVERY_VET_DAYS, future_days: int = RECENT_FUTURE_DAYS
    ) -> None:
        picker = RecentPicker.for_clinic(self.world, plan)
        for offset in range(-RECENT_PAST_DAYS, future_days):
            day = ANCHOR + timedelta(days=offset)
            if plan.hours[weekday_key(day)] is None:
                continue
            if 0 <= offset < every_vet_days:
                for vet in picker.vets:
                    for pet in picker.least_booked(1, vet):
                        picker.seen[(pet.id, vet.id)] += 1
                        self.bookings.book(pet, [vet], day, BookingAsk(past=False))
                continue
            per_day = LATER_VISITS_PER_DAY if offset >= EVERY_VET_DAYS else RECENT_VISITS_PER_DAY
            for pet in picker.least_booked(self.world.rng.randint(*per_day)):
                self.bookings.book(pet, [picker.new_face(pet)], day, BookingAsk(past=offset < 0))

    def add_steady_past(self, plan: ClinicPlan, seed: int) -> None:
        kept = self.world.rng
        self.world.rng = Random(seed)
        try:
            picker = RecentPicker.for_clinic(self.world, plan)
            for offset in range(-STEADY_PAST_DAYS, -RECENT_PAST_DAYS):
                day = ANCHOR + timedelta(days=offset)
                if plan.hours[weekday_key(day)] is None:
                    continue
                for pet in picker.least_booked(self.world.rng.randint(*FAR_VISITS_PER_DAY)):
                    self.bookings.book(pet, [picker.new_face(pet)], day, BookingAsk(past=True))
        finally:
            self.world.rng = kept

    def add_far_future(self, plan: ClinicPlan, from_days: int, seed: int) -> None:
        kept = self.world.rng
        self.world.rng = Random(seed)
        try:
            picker = RecentPicker.for_clinic(self.world, plan)
            for offset in range(from_days, FAR_FUTURE_DAYS):
                day = ANCHOR + timedelta(days=offset)
                if plan.hours[weekday_key(day)] is None:
                    continue
                for pet in picker.least_booked(self.world.rng.randint(*FAR_VISITS_PER_DAY)):
                    confirmed = self.world.rng.random() < FAR_CONFIRMED_SHARE
                    ask = BookingAsk(past=False, status="confirmed" if confirmed else None)
                    self.bookings.book(pet, [picker.new_face(pet)], day, ask)
        finally:
            self.world.rng = kept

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
