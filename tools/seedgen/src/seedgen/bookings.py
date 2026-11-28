from datetime import date, timedelta
from typing import Any

from seedgen.catalog import CANCEL_REASONS, CHECKUP_REASONS, CONDITIONS, VACCINES, Condition
from seedgen.charts import Charts
from seedgen.fixed import ScriptedVisit
from seedgen.rules import (
    ANCHOR,
    CANCEL_SHARE,
    CONDITION_VISIT_SHARE,
    EARLY_BOOKING_DAYS,
    PREFERRED_VET_SHARE,
    RECENT_BOOKING_DAYS,
    REQUESTED_SHARE,
    SOON_DAYS,
    Booking,
    BookingAsk,
    PetState,
    Slot,
    Vet,
    World,
    lead_days_for,
    no_show_probability,
    to_hhmm,
    to_minutes,
    weekday_key,
    weekday_on_or_before,
)


class Bookings:
    def __init__(self, world: World, charts: Charts) -> None:
        self.world = world
        self.charts = charts

    def open_day(self, clinic_key: str, day: date) -> tuple[date, tuple[str, str]]:
        hours = self.world.plan(clinic_key).hours
        for _ in range(7):
            span = hours[weekday_key(day)]
            if span is not None:
                return day, span
            day += timedelta(days=1)
        raise ValueError(f"clinic {clinic_key} has no opening hours")

    def booked_on(self, day: date, lead: int) -> date:
        booked = day - timedelta(days=lead)
        if booked < ANCHOR:
            return booked
        soon = (day - ANCHOR).days <= SOON_DAYS
        span = RECENT_BOOKING_DAYS if soon else EARLY_BOOKING_DAYS
        return ANCHOR - timedelta(days=self.world.rng.randint(1, span))

    def past_status(self, pet: PetState, lead: int, start: int, day: date, urgency: str) -> str:
        roll = self.world.rng.random()
        if roll < CANCEL_SHARE:
            return "cancelled"
        if roll < CANCEL_SHARE + no_show_probability(pet.owner_reliability, lead, start, day, urgency):
            return "no_show"
        return "completed"

    def book(self, pet: PetState, vets: list[Vet], day: date, ask: BookingAsk) -> Booking | None:
        past, reason, status = ask.past, ask.reason, ask.status
        day, hours = self.open_day(pet.clinic_key, day)
        if past and day >= ANCHOR:
            return None
        preferred = pet.preferred_vet in vets and self.world.rng.random() < PREFERRED_VET_SHARE
        vet = pet.preferred_vet if preferred else self.world.rng.choice(vets)
        condition: Condition | None = None
        if reason is None:
            if self.world.rng.random() < CONDITION_VISIT_SHARE:
                condition = self.world.rng.choice(CONDITIONS[pet.species])
                reason = condition.reason
                urgency = condition.urgency
            else:
                reason = self.world.rng.choice(CHECKUP_REASONS)
                if reason == "Vaccination" and not VACCINES[pet.species]:
                    reason = "Annual check-up"
                urgency = "routine"
        else:
            urgency = "routine"
        minutes = 30 if condition is not None else self.world.rng.choice((15, 30))
        start = self.world.schedule.free_start(self.world.rng, vet.id, day, hours, minutes)
        if start is None:
            return None
        lead = lead_days_for(self.world.rng, urgency)
        booked = self.booked_on(day, lead)
        if not past and status is None:
            status = "requested" if self.world.rng.random() < REQUESTED_SHARE else "confirmed"
        elif status is None:
            status = self.past_status(pet, lead, start, day, urgency)
        appointment: dict[str, Any] = {
            "id": self.world.ids.next("appointments"),
            "petId": pet.id,
            "clinicId": self.world.clinic_id(self.world.plan(pet.clinic_key)),
            "vetUserId": vet.id,
            "date": day.isoformat(),
            "time": to_hhmm(start),
            "minutes": minutes,
            "status": status,
            "reason": reason,
            "urgency": urgency,
            "bookedDate": booked.isoformat(),
            "bookedTime": to_hhmm(self.world.rng.randint(7 * 60, 22 * 60)),
            "cancelReason": self.world.rng.choice(CANCEL_REASONS) if status == "cancelled" else None,
        }
        self.world.output["appointments"].append(appointment)
        if status == "completed":
            self.charts.add_visit_records(pet, vet, Slot(day, start), condition, reason)
        return appointment, condition

    def book_scripted(self, pet: PetState, vet: Vet, visit: ScriptedVisit) -> str:
        day = weekday_on_or_before(ANCHOR - timedelta(days=visit.days_ago))
        start = to_minutes(visit.time)
        taken = self.world.schedule.busy[(vet.id, day)]
        if any(start < end and begin < start + 30 for begin, end in taken):
            raise ValueError(f"scripted visit for {pet.name} on {day} overlaps another visit")
        taken.append((start, start + 30))
        appointment_id = self.world.ids.next("appointments")
        self.world.output["appointments"].append(
            {
                "id": appointment_id,
                "petId": pet.id,
                "clinicId": self.world.clinic_id(self.world.plan(pet.clinic_key)),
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
            self.charts.scripted_record(pet, vet, day, start + 10 + index, spec)
        if visit.unpaid:
            self.world.unpaid.append(appointment_id)
        for kind in visit.files:
            self.world.files.append({"appointmentId": appointment_id, "kind": kind})
        return appointment_id
