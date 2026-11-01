import itertools
import random
from collections import Counter, defaultdict
from datetime import date
from typing import Any

from seedgen.build import generate
from seedgen.catalog import LabTest
from seedgen.generate import (
    ANCHOR,
    CLINIC_PLANS,
    lab_result,
    no_show_probability,
    pick_weighted,
    to_hhmm,
    to_minutes,
)


def test_same_seed_gives_identical_output(manifest: dict[str, Any], data: dict[str, Any]) -> None:
    assert generate(manifest) == data


def test_other_seed_gives_other_output(manifest: dict[str, Any], data: dict[str, Any]) -> None:
    assert generate(manifest, seed=7)["appointments"] != data["appointments"]


def test_ids_are_unique_and_never_reuse_manifest_ids(manifest: dict[str, Any], data: dict[str, Any]) -> None:
    manifest_ids = {
        *(row["id"] for table in ("clinics", "users", "owners", "pets") for row in manifest[table].values()),
        *(value for table in ("records", "appointments") for value in manifest[table].values()),
    }
    generated = [
        *(row["id"] for row in data["clinics"]),
        *(row["id"] for row in data["vets"]),
        *(row["userId"] for row in data["owners"]),
        *(row["ownerId"] for row in data["owners"]),
        *(row["id"] for row in data["pets"]),
        *(row["id"] for row in data["appointments"]),
        *(row["id"] for row in data["records"]),
    ]
    assert len(generated) == len(set(generated))
    assert not manifest_ids & set(generated)


def test_every_email_is_unique_and_uses_a_test_domain(manifest: dict[str, Any], data: dict[str, Any]) -> None:
    emails = [row["email"] for row in (*data["vets"], *data["owners"])]
    assert len(emails) == len(set(emails))
    assert not set(emails) & {user["email"] for user in manifest["users"].values()}
    assert all(email.endswith("@test.com") for email in emails)


def test_no_vet_is_double_booked(data: dict[str, Any]) -> None:
    by_vet_day: dict[tuple[str, str], list[tuple[int, int]]] = defaultdict(list)
    for row in data["appointments"]:
        start = to_minutes(row["time"])
        by_vet_day[(row["vetUserId"], row["date"])].append((start, start + row["minutes"]))
    for spans in by_vet_day.values():
        ordered = sorted(spans)
        assert all(left[1] <= right[0] for left, right in itertools.pairwise(ordered))


def test_appointments_fall_inside_opening_hours(data: dict[str, Any], manifest: dict[str, Any]) -> None:
    clinic_hours = {}
    for plan in CLINIC_PLANS:
        clinic_id = (
            manifest["clinics"][plan.key]["id"]
            if plan.key in manifest["clinics"]
            else next(row["id"] for row in data["clinics"] if row["slug"] == plan.slug)
        )
        clinic_hours[clinic_id] = plan.hours
    weekdays = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")
    for row in data["appointments"]:
        span = clinic_hours[row["clinicId"]][weekdays[date.fromisoformat(row["date"]).weekday()]]
        assert span is not None
        start = to_minutes(row["time"])
        assert to_minutes(span[0]) <= start
        assert start + row["minutes"] <= to_minutes(span[1])


def test_past_and_future_statuses(data: dict[str, Any]) -> None:
    for row in data["appointments"]:
        if date.fromisoformat(row["date"]) < ANCHOR:
            assert row["status"] in {"completed", "cancelled", "no_show"}
        else:
            assert row["status"] in {"requested", "confirmed"}
        assert date.fromisoformat(row["bookedDate"]) <= date.fromisoformat(row["date"])
        assert date.fromisoformat(row["bookedDate"]) < ANCHOR
        assert (row["cancelReason"] is not None) == (row["status"] == "cancelled")


def test_status_mix_is_realistic(data: dict[str, Any]) -> None:
    past = [row for row in data["appointments"] if date.fromisoformat(row["date"]) < ANCHOR]
    counts = Counter(row["status"] for row in past)
    assert 0.75 < counts["completed"] / len(past) < 0.88
    assert 0.05 < counts["no_show"] / len(past) < 0.15
    assert 0.05 < counts["cancelled"] / len(past) < 0.13
    assert len(data["appointments"]) > 3000


def test_records_belong_to_completed_visits(data: dict[str, Any]) -> None:
    completed = {(row["petId"], row["date"]) for row in data["appointments"] if row["status"] == "completed"}
    for record in data["records"]:
        assert (record["petId"], record["date"]) in completed


def test_record_shapes(data: dict[str, Any]) -> None:
    kinds = Counter(record["kind"] for record in data["records"])
    assert set(kinds) == {"weight", "vaccination", "visit", "note", "lab", "imaging", "procedure", "allergy"}
    for record in data["records"]:
        payload = record["data"]
        if record["kind"] == "weight":
            assert payload["kg"] > 0
        elif record["kind"] == "vaccination":
            assert date.fromisoformat(payload["nextDueAt"]) > date.fromisoformat(record["date"])
        elif record["kind"] == "visit":
            assert payload["diagnosis"]
            assert all(med["name"] and med["dosage"] for med in payload["medications"])
        elif record["kind"] == "note":
            assert payload["text"]
        else:
            assert payload


def test_existing_pets_get_history_and_existing_owners_get_extra_pets(
    manifest: dict[str, Any], data: dict[str, Any]
) -> None:
    max_id = manifest["pets"]["max"]["id"]
    assert sum(row["petId"] == max_id for row in data["appointments"]) > 3
    mia_owner = manifest["owners"]["miaWalker"]["id"]
    assert [pet["name"] for pet in data["pets"] if pet["ownerId"] == mia_owner] == ["Pepper"]


def test_new_clinics_have_managers(data: dict[str, Any], manifest: dict[str, Any]) -> None:
    new_clinic_ids = {row["id"] for row in data["clinics"]}
    managers = set(data["managers"])
    assert manifest["users"]["anaNovak"]["id"] in managers
    for clinic_id in new_clinic_ids:
        assert any(vet["isManager"] and vet["clinicId"] == clinic_id for vet in data["vets"])


def test_no_show_probability_rises_with_unreliable_owners_and_long_lead_times() -> None:
    monday = date(2026, 11, 2)
    reliable = no_show_probability(0.98, 2, 10 * 60, monday, "routine")
    flaky = no_show_probability(0.4, 40, 8 * 60, monday, "routine")
    assert flaky > reliable
    assert 0.01 <= reliable <= 0.6
    assert no_show_probability(0.0, 90, 7 * 60, monday, "routine") == 0.52
    assert no_show_probability(1.0, 0, 12 * 60, date(2026, 11, 3), "urgent") == 0.01


def test_time_helpers_round_trip() -> None:
    assert to_hhmm(to_minutes("07:45")) == "07:45"


def test_pick_weighted_falls_back_to_last_option() -> None:
    class AlwaysOne:
        def random(self) -> float:
            return 1.0

    assert pick_weighted(AlwaysOne(), (("a", 0.5), ("b", 0.5))) == "b"  # type: ignore[arg-type]


def test_fixture_pets_keep_their_own_vaccinations(manifest: dict[str, Any], data: dict[str, Any]) -> None:
    fixture_pets = {pet["id"] for pet in manifest["pets"].values()}
    assert not [r for r in data["records"] if r["petId"] in fixture_pets and r["kind"] == "vaccination"]


def test_clinical_records_cover_labs_imaging_procedures_and_allergies(data: dict[str, Any]) -> None:
    by_kind: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in data["records"]:
        by_kind[row["kind"]].append(row["data"])
    assert {"lab", "imaging", "procedure", "allergy"} <= set(by_kind)
    assert all(lab["flag"] in {"low", "normal", "high"} and lab["unit"] for lab in by_kind["lab"])
    assert {lab["flag"] for lab in by_kind["lab"]} == {"low", "normal", "high"}
    assert all(
        image["modality"] in {"xray", "ultrasound"} and image["findings"] for image in by_kind["imaging"]
    )
    assert all(allergy["severity"] in {"mild", "moderate", "severe"} for allergy in by_kind["allergy"])
    allergic_pets = [row["petId"] for row in data["records"] if row["kind"] == "allergy"]
    assert len(allergic_pets) == len(set(allergic_pets))


def test_lab_results_are_flagged_against_their_reference_range() -> None:
    test = LabTest("Glucose", "mg/dL", 70, 143, 0)
    flags = {lab_result(test, random.Random(seed))["flag"] for seed in range(60)}
    assert flags == {"low", "normal", "high"}
    assert lab_result(test, random.Random(1))["referenceRange"] == "70-143"


def test_some_owners_lapsed_and_future_bookings_are_spread_over_recent_weeks(data: dict[str, Any]) -> None:
    last_visit: dict[str, date] = {}
    pet_owner = {pet["id"]: pet["ownerId"] for pet in data["pets"]}
    for row in data["appointments"]:
        owner = pet_owner.get(row["petId"])
        if owner is None:
            continue
        day = date.fromisoformat(row["date"])
        last_visit[owner] = max(last_visit.get(owner, day), day)
    lapsed = [owner for owner, day in last_visit.items() if (ANCHOR - day).days > 365]
    assert 0.05 < len(lapsed) / len(last_visit) < 0.25
    future = [row for row in data["appointments"] if date.fromisoformat(row["date"]) >= ANCHOR]
    booked = {row["bookedDate"] for row in future}
    assert all(date.fromisoformat(day) < ANCHOR for day in booked)
    assert len(booked) >= 15
    assert len(future) < len(data["pets"])
