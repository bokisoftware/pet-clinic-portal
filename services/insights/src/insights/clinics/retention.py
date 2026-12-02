from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Final
from uuid import UUID

from insights.projection.records import UPCOMING_STATUSES, AppointmentRecord

ACTIVE_WINDOW: Final = timedelta(days=365)


LAPSED_WINDOW: Final = timedelta(days=730)


LAPSED_SHOWN: Final = 50


@dataclass(frozen=True, slots=True)
class LapsedClient:
    owner_user_id: UUID
    pet_ids: tuple[UUID, ...]
    last_visit_at: datetime
    visits: int


@dataclass(frozen=True, slots=True)
class Retention:
    active_clients: int
    lapsed_clients: int
    lapsed: tuple[LapsedClient, ...]

    @property
    def lapsed_rate(self) -> float | None:
        known = self.active_clients + self.lapsed_clients
        return round(self.lapsed_clients / known, 4) if known else None


def retention(rows: Iterable[AppointmentRecord], now: datetime) -> Retention:
    visits: dict[UUID, list[AppointmentRecord]] = defaultdict(list)
    booked: set[UUID] = set()
    for row in rows:
        if row.status == "completed" and row.starts_at <= now:
            visits[row.owner_user_id].append(row)
        elif row.status in UPCOMING_STATUSES and row.starts_at > now:
            booked.add(row.owner_user_id)
    active = 0
    lapsed: list[LapsedClient] = []
    for owner, owner_visits in visits.items():
        last = max(visit.starts_at for visit in owner_visits)
        if now - last <= ACTIVE_WINDOW or owner in booked:
            active += 1
        elif now - last <= LAPSED_WINDOW:
            pets = tuple(sorted({visit.pet_id for visit in owner_visits}, key=str))
            lapsed.append(LapsedClient(owner, pets, last, len(owner_visits)))
    lapsed.sort(key=lambda client: (client.last_visit_at, str(client.owner_user_id)), reverse=True)
    return Retention(active_clients=active, lapsed_clients=len(lapsed), lapsed=tuple(lapsed[:LAPSED_SHOWN]))
