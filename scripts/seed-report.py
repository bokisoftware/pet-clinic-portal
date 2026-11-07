#!/usr/bin/env python3
"""Seed report: what each showcase clinic, demo sandbox, vet and fixed account holds in the live databases."""

import argparse
import json
import subprocess
import sys
import time
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

REPO = Path(__file__).resolve().parents[1]
DOCUMENTS_PLAN = REPO / "services" / "documents" / "demo-files.json"
MANIFEST = REPO / "services" / "portal" / "src" / "db" / "seed" / "manifest.json"
FIXED_VETS = ("annJames", "benCarter", "williamClark", "lauraMiller")
FIXED_OWNERS = ("miaWalker", "samRiversNorth", "noahReed", "samRiversSouth")
DRAFT_AFTER = timedelta(hours=48)
SETTLE_GRACE = timedelta(minutes=15)


def query(database: str, sql: str) -> list[list[str]]:
    command = ["docker", "compose", "-f", "docker-compose.yml", "exec", "-T", "db"]
    command += ["psql", "-U", "pet_portal", "-d", database, "-At", "-F", "\t", "-c", sql]
    result = subprocess.run(command, cwd=REPO, capture_output=True, text=True, check=True)
    return [line.split("\t") for line in result.stdout.splitlines() if line]


def instant(text: str) -> datetime | None:
    return datetime.fromisoformat(text) if text else None


@dataclass(frozen=True)
class Appointment:
    id: str
    pet: str
    clinic: str
    vet: str
    status: str
    starts: datetime
    ends: datetime


@dataclass(frozen=True)
class Thread:
    id: str
    clinic: str
    owner: str
    pet: str
    vet: str
    last_author: str
    last_at: datetime


class Snapshot:
    def __init__(self) -> None:
        api = "pet_portal"
        self.now = datetime.now(UTC)
        self.sandboxes = {row[0]: (row[1], row[2]) for row in query(api, "select clinic_id, vet_user_id, owner_user_id from demo_sandboxes")}
        self.clinics = {row[0]: (row[1], row[2], row[3]) for row in query(api, "select id, name, slug, timezone from clinics")}
        self.users = {row[0]: (row[1], row[2], row[3], row[4]) for row in query(api, "select id, display_name, role, coalesce(clinic_id::text, ''), email from users")}
        self.owners = {row[0]: (row[1], row[2]) for row in query(api, "select id, user_id, clinic_id from owners")}
        self.pets = {row[0]: (row[1], row[2], row[3]) for row in query(api, "select id, clinic_id, owner_id, name from pets")}
        self.appointments = [
            Appointment(row[0], row[1], row[2], row[3], row[4], datetime.fromisoformat(row[5]), datetime.fromisoformat(row[6]))
            for row in query(api, "select id, pet_id, clinic_id, vet_user_id, status, starts_at, ends_at from appointments")
        ]
        self.records = Counter()
        self.record_kinds: dict[str, set[str]] = defaultdict(set)
        for pet, kind, count in query(api, "select pet_id, kind, count(*) from records group by 1, 2"):
            self.records[pet] += int(count)
            self.record_kinds[pet].add(kind)
        self.threads = [
            Thread(row[0], row[1], row[2], row[3], row[4], row[5], datetime.fromisoformat(row[6]))
            for row in query(
                api,
                """select c.id, c.clinic_id, c.owner_id, coalesce(c.pet_id::text, ''), coalesce(c.assigned_vet_user_id::text, ''),
                          m.author_user_id, m.created_at
                   from conversations c
                   join lateral (select author_user_id, created_at from messages where conversation_id = c.id
                                 order by created_at desc limit 1) m on true""",
            )
        ]
        self.reads = {(row[0], row[1]): datetime.fromisoformat(row[2]) for row in query(api, "select conversation_id, user_id, last_read_at from conversation_reads")}
        self.notifications = [
            (row[0], row[1], datetime.fromisoformat(row[2]), row[3] == "t")
            for row in query(api, "select recipient_user_id, clinic_id, created_at, read_at is null from notifications")
        ]
        self.chats = [(row[0], row[1], row[2]) for row in query(api, "select clinic_id, owner_id, pet_id from assistant_conversations")]
        self.invoices = [
            (row[0], row[1], row[2], row[3], datetime.fromisoformat(row[4]))
            for row in query("billing", "select clinic_id, pet_id, owner_user_id, status, appointment_ends_at from invoices")
        ]
        self.files = [(row[0], row[1]) for row in query("documents", "select clinic_id, pet_id from files")]
        self.campaigns = [(row[0], row[1]) for row in query("campaigns", "select clinic_id, status from campaigns")]

    def zone(self, clinic: str) -> ZoneInfo:
        return ZoneInfo(self.clinics[clinic][2])

    def local_day(self, clinic: str, moment: datetime) -> str:
        return moment.astimezone(self.zone(clinic)).date().isoformat()


def invoice_text(statuses: Counter[str]) -> str:
    return " ".join(f"{status}={statuses[status]}" for status in ("draft", "issued", "paid", "void") if statuses[status])


def unread_for(snap: Snapshot, user: str, threads: list[Thread]) -> int:
    return sum(
        1
        for thread in threads
        if thread.last_author != user and snap.reads.get((thread.id, user), datetime.min.replace(tzinfo=UTC)) < thread.last_at
    )


def of_clinic[Row](rows: list[Row], clinic: str, clinic_of: Callable[[Row], str]) -> list[Row]:
    return [row for row in rows if clinic_of(row) == clinic]


def appointment_text(snap: Snapshot, appointments: list[Appointment], pets: int) -> str:
    past = Counter(a.status for a in appointments if a.starts <= snap.now)
    upcoming = sum(1 for a in appointments if a.starts > snap.now and a.status in ("requested", "confirmed"))
    visits_per_pet = (past["completed"] + past["no_show"]) / max(pets, 1)
    return (
        f"appointments {len(appointments)} "
        f"(past completed {past['completed']}, no-show {past['no_show']}, cancelled {past['cancelled']}; upcoming {upcoming}; "
        f"{visits_per_pet:.1f} past visits per pet)"
    )


def clinic_line(snap: Snapshot, clinic: str) -> str:
    name, slug, _ = snap.clinics[clinic]
    pets = [pet for pet, (pet_clinic, _, _) in snap.pets.items() if pet_clinic == clinic]
    owners = {owner for owner, (_, owner_clinic) in snap.owners.items() if owner_clinic == clinic}
    appointments = of_clinic(snap.appointments, clinic, lambda a: a.clinic)
    invoices = Counter(row[3] for row in of_clinic(snap.invoices, clinic, lambda row: row[0]))
    files = len(of_clinic(snap.files, clinic, lambda row: row[0]))
    threads = len(of_clinic(snap.threads, clinic, lambda t: t.clinic))
    notifications = len(of_clinic(snap.notifications, clinic, lambda row: row[1]))
    chats = len(of_clinic(snap.chats, clinic, lambda row: row[0]))
    campaigns = Counter(row[1] for row in of_clinic(snap.campaigns, clinic, lambda row: row[0]))
    return (
        f"{name} ({slug}): pets {len(pets)}, owners {len(owners)}, {appointment_text(snap, appointments, len(pets))}, "
        f"invoices {sum(invoices.values())} [{invoice_text(invoices)}], "
        f"files {files}, conversations {threads}, notifications {notifications}, chats {chats}, "
        f"campaigns {sum(campaigns.values())} [{' '.join(f'{k}={v}' for k, v in sorted(campaigns.items()))}]"
    )


def vet_load(snap: Snapshot, vet: str, clinic: str) -> tuple[int, int, int]:
    today = snap.local_day(clinic, snap.now)
    week_end = snap.now + timedelta(days=7)
    year_ago = snap.now - timedelta(days=365)
    mine = [a for a in snap.appointments if a.vet == vet and a.status != "cancelled"]
    todays = sum(1 for a in mine if snap.local_day(clinic, a.starts) == today)
    week = sum(1 for a in mine if snap.now <= a.starts < week_end or snap.local_day(clinic, a.starts) == today)
    patients = {a.pet for a in mine if a.status == "completed" and year_ago <= a.starts <= snap.now}
    return todays, week, len(patients)


def vet_line(snap: Snapshot, vet: str) -> str:
    name, _, clinic, _ = snap.users[vet]
    todays, week, patients = vet_load(snap, vet, clinic)
    to_issue = sum(1 for c, _, _, status, _ in snap.invoices if c == clinic and status == "draft")
    clinic_threads = [t for t in snap.threads if t.clinic == clinic and t.vet == vet]
    unread_threads = unread_for(snap, vet, clinic_threads)
    unread_notes = sum(1 for user, _, _, unread in snap.notifications if user == vet and unread)
    return (
        f"{name}: today {todays}, today and next 7 days {week}, invoices to issue (clinic) {to_issue}, "
        f"unread threads {unread_threads} of {len(clinic_threads)}, unread notifications {unread_notes}, patients seen in 12 months {patients}"
    )


def pet_line(snap: Snapshot, pet: str, pet_name: str) -> str:
    visits = Counter(a.status for a in snap.appointments if a.pet == pet and a.starts <= snap.now)
    upcoming = sum(1 for a in snap.appointments if a.pet == pet and a.starts > snap.now and a.status in ("requested", "confirmed"))
    invoices = Counter(status for _, invoice_pet, _, status, _ in snap.invoices if invoice_pet == pet)
    files = sum(1 for _, file_pet in snap.files if file_pet == pet)
    threads = sum(1 for t in snap.threads if t.pet == pet)
    chats = sum(1 for _, _, chat_pet in snap.chats if chat_pet == pet)
    kinds = ",".join(sorted(snap.record_kinds[pet] & {"lab", "imaging", "vaccination"}))
    return (
        f"  {pet_name}: visits {visits['completed'] + visits['no_show']} (completed {visits['completed']}, no-show {visits['no_show']}), "
        f"upcoming {upcoming}, records {snap.records[pet]} ({kinds}), invoices [{invoice_text(invoices) or 'none'}], "
        f"files {files}, threads {threads}, chats {chats}"
    )


def owner_lines(snap: Snapshot, owner_user: str) -> list[str]:
    name, _, clinic, _ = snap.users[owner_user]
    owner_ids = {owner for owner, (user, _) in snap.owners.items() if user == owner_user}
    recent = snap.now - timedelta(days=7)
    notes = [(at, unread) for user, _, at, unread in snap.notifications if user == owner_user]
    lines = [
        f"{name} @ {snap.clinics[clinic][0]}: notifications {len(notes)} (last 7 days {sum(1 for at, _ in notes if at >= recent)}, unread {sum(1 for _, u in notes if u)})"
    ]
    for pet, (_, pet_owner, pet_name) in sorted(snap.pets.items(), key=lambda item: item[1][2]):
        if pet_owner in owner_ids:
            lines.append(pet_line(snap, pet, pet_name))
    return lines


def settled(snap: Snapshot, expected_files: int) -> tuple[bool, str]:
    late_drafts = sum(1 for _, _, _, status, ends in snap.invoices if status == "draft" and ends < snap.now - DRAFT_AFTER - SETTLE_GRACE)
    completed_past = sum(1 for a in snap.appointments if a.status in ("completed", "no_show") and a.ends <= snap.now - timedelta(minutes=5))
    invoiced = len(snap.invoices)
    files = len(snap.files)
    done = late_drafts == 0 and invoiced >= completed_past and files >= expected_files
    return done, f"invoices {invoiced}/{completed_past}, drafts older than 48 h {late_drafts}, files {files}/{expected_files}"


def wait_until_settled(timeout_minutes: int) -> Snapshot:
    expected_files = len(json.loads(DOCUMENTS_PLAN.read_text())["files"])
    deadline = time.monotonic() + timeout_minutes * 60
    while True:
        snap = Snapshot()
        done, progress = settled(snap, expected_files)
        print(f"waiting for billing and documents: {progress}", file=sys.stderr)
        if done or time.monotonic() > deadline:
            return snap
        time.sleep(30)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wait", type=int, default=0, metavar="MINUTES", help="wait up to this long for billing and documents to settle")
    args = parser.parse_args()
    snap = wait_until_settled(args.wait) if args.wait else Snapshot()
    manifest = json.loads(MANIFEST.read_text())
    showcase = sorted((c for c in snap.clinics if c not in snap.sandboxes), key=lambda c: snap.clinics[c][1])
    totals = Counter(status for _, _, _, status, _ in snap.invoices)
    print(f"Seed report, {snap.now:%Y-%m-%d %H:%M} UTC")
    print(f"clinics {len(snap.clinics)} (showcase {len(showcase)}, demo sandboxes {len(snap.sandboxes)}); invoices {len(snap.invoices)} [{invoice_text(totals)}]; files {len(snap.files)}; campaigns {len(snap.campaigns)}")
    print("\nShowcase clinics")
    for clinic in showcase:
        print("  " + clinic_line(snap, clinic))
    print("\nDemo sandboxes")
    for clinic in sorted(snap.sandboxes, key=lambda c: snap.clinics[c][1]):
        print("  " + clinic_line(snap, clinic))
    print("\nVets")
    for key in FIXED_VETS:
        print("  " + vet_line(snap, manifest["users"][key]["id"]))
    first_sandbox = min(snap.sandboxes, key=lambda c: snap.clinics[c][1])
    second_vets = [user for user, (_, role, clinic, _) in snap.users.items() if role == "vet" and clinic == first_sandbox]
    for vet in sorted(second_vets, key=lambda v: snap.users[v][0]):
        print(f"  [{snap.clinics[first_sandbox][1]}] " + vet_line(snap, vet))
    print("\nFixed accounts")
    for key in FIXED_OWNERS:
        for line in owner_lines(snap, manifest["users"][key]["id"]):
            print("  " + line)
    for clinic in sorted(snap.sandboxes, key=lambda c: snap.clinics[c][1]):
        owner = snap.sandboxes[clinic][1]
        lines = owner_lines(snap, owner)
        print(f"  [{snap.clinics[clinic][1]}] " + lines[0])
        for line in lines[1:]:
            print("  " + line)


if __name__ == "__main__":
    main()
