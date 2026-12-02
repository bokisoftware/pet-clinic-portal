from datetime import date, datetime
from functools import cache
from typing import Final
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

FALLBACK_TIMEZONE: Final = "UTC"


@cache
def zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo(FALLBACK_TIMEZONE)


def local_datetime(moment: datetime, timezone: str) -> datetime:
    return moment.astimezone(zone(timezone))


def local_date(moment: datetime, timezone: str) -> date:
    return local_datetime(moment, timezone).date()
