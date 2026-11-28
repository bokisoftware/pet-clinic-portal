from typing import Any

from seedgen.extras import Extras
from seedgen.generate import Generator
from seedgen.rules import CLINIC_PLANS, RECENT_FUTURE_DAYS
from seedgen.sandboxes import generate_sandboxes

DEFAULT_SEED = 20261102
CHATS_PER_CLINIC = 2
FAR_FUTURE_SEED = 500
STEADY_PAST_SEED = 700
FILE_KINDS = ("lab", "imaging", "vaccination")
FILES_PER_PET = 3
MAX_EXTRA_FILES = 200


def more_files(dataset: dict[str, Any], planned: list[dict[str, str]]) -> list[dict[str, str]]:
    have = {(row["appointmentId"], row["kind"]) for row in planned}
    visits = {
        (row["petId"], row["date"]): row["id"]
        for row in dataset["appointments"]
        if row["status"] == "completed"
    }
    counted: dict[str, int] = {}
    files: list[dict[str, str]] = []
    records = sorted(dataset["records"], key=lambda row: (row["date"], row["id"]), reverse=True)
    for record in records:
        visit = visits.get((record["petId"], record["date"]))
        if record["kind"] not in FILE_KINDS or visit is None or (visit, record["kind"]) in have:
            continue
        if counted.get(record["petId"], 0) >= FILES_PER_PET:
            continue
        if len(files) >= MAX_EXTRA_FILES:
            break
        have.add((visit, record["kind"]))
        counted[record["petId"]] = counted.get(record["petId"], 0) + 1
        files.append({"appointmentId": visit, "kind": record["kind"]})
    return sorted(files, key=lambda row: (row["appointmentId"], row["kind"]))


def generate(manifest: dict[str, Any], seed: int = DEFAULT_SEED) -> dict[str, Any]:
    generator = Generator(manifest, seed)
    data = generator.run()
    extras = Extras(generator)
    for plan in CLINIC_PLANS:
        extras.add_threads(plan, plan.threads)
        extras.add_chats(plan, CHATS_PER_CLINIC)
    extras.add_fixed_owner_chats()
    extras.add_fixed_owner_threads()
    data["conversations"] = generator.output["conversations"]
    data["assistantChats"] = generator.output["assistantChats"]
    sandboxes, sandbox_campaigns, sandbox_plans = generate_sandboxes(manifest, seed, generator.ids)
    data["sandboxes"] = sandboxes
    for index, plan in enumerate(CLINIC_PLANS):
        generator.histories.add_far_future(plan, RECENT_FUTURE_DAYS, seed + FAR_FUTURE_SEED + index)
        generator.histories.add_steady_past(plan, seed + STEADY_PAST_SEED + index)
    showcase = [extras.showcase_campaigns(plan, index) for index, plan in enumerate(CLINIC_PLANS)]
    data["campaignPlan"] = {"clinics": showcase + sandbox_campaigns}
    data["billingPlan"] = {"unpaidAppointmentIds": generator.unpaid + sandbox_plans.unpaid}
    planned = generator.files + sandbox_plans.files
    data["documentsPlan"] = {"files": planned + more_files(data, planned) + more_files(sandboxes, planned)}
    return data
