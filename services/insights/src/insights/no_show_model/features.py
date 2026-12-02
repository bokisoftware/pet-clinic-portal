from bisect import bisect_left
from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from itertools import accumulate
from typing import Final
from uuid import UUID

import numpy as np
from numpy.typing import NDArray

from insights.clinics.local_time import local_datetime
from insights.events.types import SPECIES, Urgency
from insights.projection.records import AppointmentRecord

GLOBAL_NO_SHOW_PRIOR: Final = 0.08


OWNER_PRIOR_WEIGHT: Final = 2.0


DAYS_PER_YEAR: Final = 365.25


WEEKDAY_NAMES: Final = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


URGENCY_LEVEL: Final[dict[Urgency | None, float]] = {None: 0.0, "routine": 0.0, "soon": 1.0, "urgent": 2.0}


FEATURE_NAMES: Final[tuple[str, ...]] = (
    "lead_time_days",
    "hour_of_day",
    *(f"weekday_{name}" for name in WEEKDAY_NAMES),
    "owner_prior_no_show_rate",
    "owner_prior_visits",
    "pet_age_years",
    "pet_age_unknown",
    *(f"species_{species}" for species in SPECIES),
    "urgency",
    "reason_length",
)


@dataclass(frozen=True, slots=True)
class OwnerPrior:
    visits: int
    no_shows: int

    @property
    def smoothed_rate(self) -> float:
        return (self.no_shows + GLOBAL_NO_SHOW_PRIOR * OWNER_PRIOR_WEIGHT) / (
            self.visits + OWNER_PRIOR_WEIGHT
        )


type HistoryCutoff = Callable[[AppointmentRecord], datetime]


def as_of_booking(appointment: AppointmentRecord) -> datetime:
    return appointment.booked_at


def as_of(moment: datetime) -> HistoryCutoff:
    def cutoff(_: AppointmentRecord) -> datetime:
        return moment

    return cutoff


def owner_priors(appointments: Iterable[AppointmentRecord], cutoff: HistoryCutoff) -> dict[UUID, OwnerPrior]:
    by_owner: dict[UUID, list[AppointmentRecord]] = defaultdict(list)
    for appointment in appointments:
        by_owner[appointment.owner_user_id].append(appointment)
    priors: dict[UUID, OwnerPrior] = {}
    for rows in by_owner.values():
        finished = sorted((row for row in rows if row.is_finished), key=lambda row: row.outcome_known_at)
        known_times = [row.outcome_known_at for row in finished]
        no_show_totals = list(accumulate((int(row.is_no_show) for row in finished), initial=0))
        for row in rows:
            moment = cutoff(row)
            count = bisect_left(known_times, moment)
            visits, no_shows = count, no_show_totals[count]
            if row.is_finished and row.outcome_known_at < moment:
                visits -= 1
                no_shows -= int(row.is_no_show)
            priors[row.appointment_id] = OwnerPrior(visits=visits, no_shows=no_shows)
    return priors


def pet_age_years(birth_date: date | None, at: datetime) -> float | None:
    if birth_date is None:
        return None
    return max(0.0, (at.date() - birth_date).days / DAYS_PER_YEAR)


def feature_vector(appointment: AppointmentRecord, prior: OwnerPrior) -> list[float]:
    local_start = local_datetime(appointment.starts_at, appointment.clinic_timezone)
    lead_days = max(0.0, (appointment.starts_at - appointment.booked_at).total_seconds() / 86400.0)
    age = pet_age_years(appointment.pet_birth_date, appointment.starts_at)
    weekday = [1.0 if local_start.weekday() == index else 0.0 for index in range(7)]
    species = [1.0 if appointment.species == name else 0.0 for name in SPECIES]
    return [
        lead_days,
        local_start.hour + local_start.minute / 60.0,
        *weekday,
        prior.smoothed_rate,
        float(prior.visits),
        age if age is not None else 0.0,
        1.0 if age is None else 0.0,
        *species,
        URGENCY_LEVEL[appointment.urgency],
        float(len(appointment.reason)),
    ]


def feature_matrix(
    targets: Sequence[AppointmentRecord], priors: dict[UUID, OwnerPrior]
) -> NDArray[np.float64]:
    if not targets:
        return np.zeros((0, len(FEATURE_NAMES)), dtype=np.float64)
    rows = [feature_vector(target, priors.get(target.appointment_id, OwnerPrior(0, 0))) for target in targets]
    return np.asarray(rows, dtype=np.float64)
