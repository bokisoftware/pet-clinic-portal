from collections import Counter
from typing import Any

from seedgen.generate import CLINIC_PLANS
from seedgen.sandboxes import SANDBOX_COUNT

FILE_RECORD_KINDS = {"lab": "lab", "imaging": "imaging", "vaccination": "vaccination"}


def appointments(data: dict[str, Any]) -> dict[str, dict[str, Any]]:
    return {row["id"]: row for row in (*data["appointments"], *data["sandboxes"]["appointments"])}


def fixed_pet_ids(data: dict[str, Any], manifest: dict[str, Any]) -> set[str]:
    owners = {manifest["owners"][key]["id"] for key in ("miaWalker", "noahReed")}
    extra = {pet["id"] for pet in data["pets"] if pet["ownerId"] in owners}
    return {pet["id"] for pet in manifest["pets"].values()} | extra


def demo_owner_pet_ids(data: dict[str, Any]) -> set[str]:
    sandbox = data["sandboxes"]
    demo_users = {entry["ownerUserId"] for entry in sandbox["pool"]}
    owners = {row["ownerId"] for row in sandbox["owners"] if row["userId"] in demo_users}
    return {pet["id"] for pet in sandbox["pets"] if pet["ownerId"] in owners}


def test_unpaid_invoices_are_completed_visits_one_per_fixed_pet(
    data: dict[str, Any], manifest: dict[str, Any]
) -> None:
    rows = appointments(data)
    unpaid = data["billingPlan"]["unpaidAppointmentIds"]
    assert len(unpaid) == len(set(unpaid))
    manifest_ids = set(manifest["appointments"].values())
    pets: Counter[str] = Counter()
    for appointment_id in unpaid:
        if appointment_id in manifest_ids:
            pets[manifest["pets"]["max"]["id"]] += 1
            continue
        assert rows[appointment_id]["status"] == "completed"
        pets[rows[appointment_id]["petId"]] += 1
    for pet_id in fixed_pet_ids(data, manifest) | demo_owner_pet_ids(data):
        assert pets[pet_id] == 1, pet_id
    new_clinics = {row["id"] for row in data["clinics"]}
    per_clinic = Counter(
        rows[a]["clinicId"] for a in unpaid if a in rows and rows[a]["clinicId"] in new_clinics
    )
    assert len(per_clinic) == len(new_clinics)
    assert all(1 <= count <= 2 for count in per_clinic.values())


def test_demo_files_point_at_visits_with_matching_records(
    data: dict[str, Any], manifest: dict[str, Any]
) -> None:
    rows = appointments(data)
    records = {
        (row["petId"], row["date"], row["kind"]) for row in (*data["records"], *data["sandboxes"]["records"])
    }
    files = data["documentsPlan"]["files"]
    assert len({(f["appointmentId"], f["kind"]) for f in files}) == len(files)
    per_pet: Counter[str] = Counter()
    for entry in files:
        visit = rows[entry["appointmentId"]]
        assert visit["status"] == "completed"
        assert (visit["petId"], visit["date"], FILE_RECORD_KINDS[entry["kind"]]) in records
        per_pet[visit["petId"]] += 1
    for pet_id in fixed_pet_ids(data, manifest) | demo_owner_pet_ids(data):
        assert 1 <= per_pet[pet_id] <= 2, pet_id


def test_every_fixed_pet_has_a_thread_and_a_chat(data: dict[str, Any], manifest: dict[str, Any]) -> None:
    with_threads = {row["petId"] for row in (*data["conversations"], *data["sandboxes"]["conversations"])}
    with_threads |= {manifest["pets"][key]["id"] for key in ("max", "luna", "rocky")}
    with_chats = {row["petId"] for row in (*data["assistantChats"], *data["sandboxes"]["assistantChats"])}
    pets = fixed_pet_ids(data, manifest) | demo_owner_pet_ids(data)
    sandbox_miso = {entry["threadPetId"] for entry in data["sandboxes"]["pool"]}
    assert pets - sandbox_miso <= with_threads
    assert pets <= with_chats


def test_ten_sandboxes_and_twenty_two_campaigns(data: dict[str, Any]) -> None:
    assert SANDBOX_COUNT == 10
    assert len(data["sandboxes"]["pool"]) == SANDBOX_COUNT
    campaigns = sum(len(clinic["campaigns"]) for clinic in data["campaignPlan"]["clinics"])
    assert campaigns == 3 * len(CLINIC_PLANS) + SANDBOX_COUNT == 22
