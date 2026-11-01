from collections import Counter
from datetime import date, timedelta
from typing import Any

from seedgen.generate import ANCHOR
from seedgen.sandboxes import BISCUIT_ANOMALY_KG, SANDBOX_COUNT


def rows_of(data: dict[str, Any], clinic_id: str, table: str) -> list[dict[str, Any]]:
    return [row for row in data["sandboxes"][table] if row["clinicId"] == clinic_id]


def strip_ids(rows: list[dict[str, Any]]) -> list[tuple[Any, ...]]:
    return sorted((row["date"], row["time"], row["status"], row["reason"]) for row in rows if "status" in row)


def test_pool_has_every_sandbox_with_distinct_clinics(data: dict[str, Any]) -> None:
    pool = data["sandboxes"]["pool"]
    assert len(pool) == SANDBOX_COUNT
    assert len({entry["clinicId"] for entry in pool}) == SANDBOX_COUNT
    assert [entry["slug"] for entry in pool][:2] == ["demo-01", "demo-02"]
    names = [clinic["name"] for clinic in data["sandboxes"]["clinics"]]
    assert len(set(names)) == SANDBOX_COUNT
    assert not any("sandbox" in name.lower() for name in names)


def test_sandboxes_hold_identical_content(data: dict[str, Any]) -> None:
    first, second = data["sandboxes"]["pool"][:2]
    first_rows = strip_ids(rows_of(data, first["clinicId"], "appointments"))
    assert first_rows == strip_ids(rows_of(data, second["clinicId"], "appointments"))
    assert len(rows_of(data, first["clinicId"], "records")) == len(
        rows_of(data, second["clinicId"], "records")
    )


def test_sandbox_ids_and_emails_do_not_clash_with_the_main_data(data: dict[str, Any]) -> None:
    sandbox = data["sandboxes"]
    tables = ("clinics", "vets", "pets", "appointments", "records")
    ids = [
        *(row["id"] for source in (sandbox, data) for table in tables for row in source[table]),
        *(row["userId"] for source in (sandbox, data) for row in source["owners"]),
    ]
    assert len(ids) == len(set(ids))
    emails = [row["email"] for table in ("vets", "owners") for row in (*sandbox[table], *data[table])]
    assert len(emails) == len(set(emails))


def test_every_sandbox_has_the_seeded_states(data: dict[str, Any]) -> None:
    tomorrow = (ANCHOR + timedelta(days=1)).isoformat()
    for entry in data["sandboxes"]["pool"]:
        appointments = rows_of(data, entry["clinicId"], "appointments")
        records = rows_of(data, entry["clinicId"], "records")
        statuses = Counter(row["status"] for row in appointments)
        assert statuses["requested"] >= 1
        assert any(row["date"] == tomorrow and row["status"] == "confirmed" for row in appointments)
        overdue = [
            row
            for row in records
            if row["kind"] == "vaccination" and date.fromisoformat(row["data"]["nextDueAt"]) < ANCHOR
        ]
        assert overdue
        anomaly = [
            row for row in records if row["petId"] == entry["anomalyPetId"] and row["kind"] == "weight"
        ]
        assert max(anomaly, key=lambda row: row["date"])["data"]["kg"] == BISCUIT_ANOMALY_KG


def test_sandbox_visits_never_double_book_a_vet(data: dict[str, Any]) -> None:
    seen = Counter(
        (row["vetUserId"], row["date"], row["time"])
        for row in data["sandboxes"]["appointments"]
        if row["status"] != "cancelled"
    )
    assert max(seen.values()) == 1
