from collections import Counter, defaultdict
from typing import Any

from seedgen.extras import THREAD_LAST_MINUTES


def all_rows(data: dict[str, Any], table: str) -> list[dict[str, Any]]:
    return [*data[table], *data["sandboxes"][table]]


def test_every_clinic_has_a_few_conversations(data: dict[str, Any], manifest: dict[str, Any]) -> None:
    per_clinic = Counter(row["clinicId"] for row in data["conversations"])
    fixed = {manifest["clinics"]["northPaws"]["id"]: 2, manifest["clinics"]["southTails"]["id"]: 1}
    showcase = {*fixed, *(row["id"] for row in data["clinics"])}
    for clinic_id in showcase:
        assert 5 <= per_clinic[clinic_id] + fixed.get(clinic_id, 0) <= 8
    sandbox = Counter(row["clinicId"] for row in data["sandboxes"]["conversations"])
    assert set(sandbox.values()) == {4}
    assert len(sandbox) == len(data["sandboxes"]["pool"])


def test_conversations_read_like_real_threads(data: dict[str, Any], manifest: dict[str, Any]) -> None:
    owners = {row["ownerId"]: row["userId"] for row in all_rows(data, "owners")}
    owners |= {owner["id"]: manifest["users"][owner["user"]]["id"] for owner in manifest["owners"].values()}
    pets = {row["id"]: row["ownerId"] for row in all_rows(data, "pets")}
    pets |= {pet["id"]: manifest["owners"][pet["owner"]]["id"] for pet in manifest["pets"].values()}
    statuses: Counter[str] = Counter()
    unread = 0
    for thread in all_rows(data, "conversations"):
        messages = thread["messages"]
        assert 2 <= len(messages) <= 6
        times = [m["minutesAgo"] for m in messages]
        assert times == sorted(times, reverse=True)
        assert len(set(times)) == len(times)
        assert times[-1] >= THREAD_LAST_MINUTES
        assert pets[thread["petId"]] == thread["ownerId"]
        people = {owners[thread["ownerId"]], thread["assignedVetUserId"]}
        assert {m["authorUserId"] for m in messages} <= people
        assert all("{" not in m["body"] for m in messages)
        reads = {r["userId"]: r["minutesAgo"] for r in thread["reads"]}
        assert set(reads) <= people
        statuses[thread["status"]] += 1
        if any(reads.get(user, 10**9) > times[-1] for user in people):
            unread += 1
    assert statuses["open"] > 0
    assert statuses["closed"] > 0
    assert unread > 0


def test_some_owners_have_saved_assistant_chats(data: dict[str, Any], manifest: dict[str, Any]) -> None:
    records = {row["id"]: row for row in all_rows(data, "records")}
    articles = set(manifest["knowledgeArticles"].values())
    per_clinic: dict[str, set[str]] = defaultdict(set)
    for chat in all_rows(data, "assistantChats"):
        per_clinic[chat["clinicId"]].add(chat["ownerId"])
        question, answer = chat["messages"]
        assert question["role"] == "user"
        assert answer["role"] == "assistant"
        assert question["minutesAgo"] > answer["minutesAgo"] > 0
        assert chat["title"] == question["content"][:80]
        assert answer["citations"]
        for citation in answer["citations"]:
            if "recordId" in citation:
                assert records[citation["recordId"]]["petId"] == chat["petId"]
            else:
                assert citation["articleId"] in articles
    showcase = [
        clinic
        for clinic in per_clinic
        if clinic not in {row["clinicId"] for row in data["sandboxes"]["pool"]}
    ]
    fixed_owners = {owner["id"] for owner in manifest["owners"].values()}
    assert len(showcase) == 4
    assert all(len(per_clinic[clinic] - fixed_owners) == 2 for clinic in showcase)
    assert fixed_owners <= {chat["ownerId"] for chat in data["assistantChats"]}
    demo_owners = {
        row["ownerId"]
        for row in data["sandboxes"]["owners"]
        if row["userId"] in {e["ownerUserId"] for e in data["sandboxes"]["pool"]}
    }
    assert {chat["ownerId"] for chat in data["sandboxes"]["assistantChats"]} >= demo_owners


def test_campaign_plan_covers_every_clinic(data: dict[str, Any], manifest: dict[str, Any]) -> None:
    plan = data["campaignPlan"]["clinics"]
    vets = {row["id"]: row for row in all_rows(data, "vets")}
    managers = set(data["managers"]) | {row["id"] for row in vets.values() if row["isManager"]}
    pool = {entry["clinicId"]: entry for entry in data["sandboxes"]["pool"]}
    assert len(plan) == 4 + len(pool)
    for clinic in plan:
        assert clinic["createdBy"] in managers
        states = [campaign["state"] for campaign in clinic["campaigns"]]
        if clinic["clinicId"] in pool:
            assert states == ["sent"]
            assert clinic["createdBy"] == pool[clinic["clinicId"]]["vetUserId"]
        else:
            assert states == ["sent", "scheduled", "draft"]
        for campaign in clinic["campaigns"]:
            assert campaign["ctaUrl"].startswith("/portal/")
            assert campaign["ctaUrl"].endswith("/appointments/new")
            assert "{" not in campaign["subject"]
            if campaign["state"] == "sent":
                assert 7 <= campaign["daysAgo"] <= 14
                assert 0 < campaign["engagement"]["emailClicked"] < campaign["engagement"]["emailOpened"] <= 1
            elif campaign["state"] == "scheduled":
                assert 1 <= campaign["daysAhead"] <= 14
