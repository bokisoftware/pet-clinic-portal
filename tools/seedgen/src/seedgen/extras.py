import random
from dataclasses import dataclass
from typing import Any

from seedgen.content import (
    CHATS,
    DRAFT_CAMPAIGN,
    SCHEDULED_CAMPAIGN,
    SENT_CAMPAIGNS,
    THREADS,
    CampaignTemplate,
    Chat,
    Thread,
)
from seedgen.generate import Generator
from seedgen.rules import ClinicPlan, OwnerState, PetState

TITLE_LENGTH = 80
CAUGHT_UP_SHARE = 0.5
FIXED_OWNER_CHATS = ("max", "pepper", "luna", "rocky", "kiwi", "biscuit")
FIXED_OWNER_THREADS = (
    ("pepper", "annJames", "Eating less than usual"),
    ("kiwi", "lauraMiller", "Cage cleaning"),
    ("biscuit", "lauraMiller", "Hay and pellets"),
)
FIXED_CHAT_MINUTES = (2 * 24 * 60, 6 * 24 * 60)
THREAD_START_MINUTES = (6 * 60, 20 * 24 * 60)
THREAD_LAST_MINUTES = 3 * 60
CHAT_START_MINUTES = (24 * 60, 25 * 24 * 60)
SHOWCASE_SENT_DAYS_AGO = (9, 10, 11, 12)
SHOWCASE_SCHEDULED_DAYS_AHEAD = (3, 4, 5, 6)
SANDBOX_SENT_DAYS_AGO = 8
DRAFT_DAYS_AGO = 2
SHOWCASE_ENGAGEMENT = {
    "emailOpened": 0.5,
    "emailClicked": 0.18,
    "inAppRead": 0.6,
    "inAppClicked": 0.2,
    "unsubscribed": 1,
}
SANDBOX_ENGAGEMENT = {
    "emailOpened": 0.6,
    "emailClicked": 0.2,
    "inAppRead": 0.6,
    "inAppClicked": 0.2,
    "unsubscribed": 0,
}


@dataclass(frozen=True)
class Participants:
    owner: OwnerState
    pet: PetState
    vet_user_id: str


def fill(text: str, pet: PetState, owner: OwnerState) -> str:
    return text.replace("{pet}", pet.name).replace("{owner}", owner.first_name)


def campaign_entry(
    template: CampaignTemplate, clinic_name: str, slug: str, state: str, **timing: Any
) -> dict[str, Any]:
    return {
        "name": template.name,
        "subject": template.subject.replace("{clinic}", clinic_name),
        "body": template.body,
        "ctaLabel": template.cta_label,
        "ctaUrl": f"/portal/{slug}/appointments/new",
        "audience": template.audience,
        "inApp": True,
        "email": True,
        "state": state,
        **timing,
    }


class Extras:
    def __init__(self, gen: Generator, seed_offset: int = 3) -> None:
        self.gen = gen
        self.rng = random.Random(gen.seed + seed_offset)

    def active_owners(self, plan: ClinicPlan, exclude: set[str]) -> list[OwnerState]:
        return [
            owner
            for owner in self.gen.owners_by_clinic[plan.key]
            if not owner.lapsed and owner.pets and owner.user_id not in exclude
        ]

    def add_threads(self, plan: ClinicPlan, count: int, exclude: set[str] | None = None) -> None:
        owners = self.active_owners(plan, exclude or set())
        templates = list(THREADS)
        self.rng.shuffle(templates)
        made = 0
        for owner in self.rng.sample(owners, len(owners)):
            if made == count:
                return
            pet = self.rng.choice(owner.pets)
            template = next((t for t in templates if pet.species in t.species), None)
            if template is None:
                continue
            templates.remove(template)
            vet = self.rng.choice(self.gen.vets_by_clinic[plan.key])
            self.add_thread(plan, template, Participants(owner, pet, vet.id))
            made += 1

    def add_thread(self, plan: ClinicPlan, template: Thread, who: Participants) -> None:
        users = {"owner": who.owner.user_id, "vet": who.vet_user_id}
        minutes = self.rng.randint(*THREAD_START_MINUTES)
        messages: list[dict[str, Any]] = []
        for index, line in enumerate(template.lines):
            if index > 0:
                gap = self.rng.randint(20, 18 * 60)
                floor = THREAD_LAST_MINUTES + (len(template.lines) - index - 1) * 10
                minutes = max(minutes - gap, floor)
            messages.append(
                {
                    "authorUserId": users[line.by],
                    "minutesAgo": minutes,
                    "body": fill(line.text, who.pet, who.owner),
                }
            )
        last_by = template.lines[-1].by
        reads = []
        for role, user_id in users.items():
            own = [
                m["minutesAgo"] for m, line in zip(messages, template.lines, strict=True) if line.by == role
            ]
            caught_up = template.status == "closed" or role == last_by or self.rng.random() < CAUGHT_UP_SHARE
            if caught_up:
                reads.append({"userId": user_id, "minutesAgo": messages[-1]["minutesAgo"]})
            elif own:
                reads.append({"userId": user_id, "minutesAgo": min(own)})
        self.gen.output["conversations"].append(
            {
                "id": self.gen.ids.next("conversations"),
                "clinicId": self.gen.clinic_id(plan),
                "ownerId": who.owner.owner_id,
                "petId": who.pet.id,
                "subject": template.subject,
                "status": template.status,
                "assignedVetUserId": who.vet_user_id,
                "messages": messages,
                "reads": reads,
            }
        )

    def add_chats(self, plan: ClinicPlan, owners_count: int, exclude: set[str] | None = None) -> None:
        owners = self.active_owners(plan, exclude or set())
        made = 0
        for owner in self.rng.sample(owners, len(owners)):
            if made == owners_count:
                return
            options = [(pet, chat) for pet in owner.pets for chat in CHATS if self.fits(pet, chat)]
            if not options:
                continue
            for pet, chat in self.rng.sample(options, min(len(options), self.rng.randint(1, 2))):
                self.add_chat(plan, owner, pet, chat, self.rng.randint(*CHAT_START_MINUTES))
            made += 1

    def fixed_owner(self, pet_key: str) -> OwnerState:
        manifest = self.gen.manifest
        owner = manifest["owners"][self.gen.fixed_owner_of[pet_key]]
        user = manifest["users"][owner["user"]]
        return OwnerState(
            user_id=user["id"],
            owner_id=owner["id"],
            first_name=user["displayName"].split()[0],
            clinic_key=user["clinic"],
            lapsed=False,
        )

    def add_fixed_owner_chats(self) -> None:
        for pet_key in FIXED_OWNER_CHATS:
            pet = self.gen.fixture_pets[pet_key]
            person = self.fixed_owner(pet_key)
            options = [chat for chat in CHATS if self.fits(pet, chat)]
            for offset, chat in enumerate(options[:2]):
                minutes = FIXED_CHAT_MINUTES[offset % len(FIXED_CHAT_MINUTES)]
                self.add_chat(self.gen.plan(pet.clinic_key), person, pet, chat, minutes)

    def add_fixed_owner_threads(self) -> None:
        for pet_key, vet_key, subject in FIXED_OWNER_THREADS:
            pet = self.gen.fixture_pets[pet_key]
            template = next(thread for thread in THREADS if thread.subject == subject)
            vet_id = self.gen.manifest["users"][vet_key]["id"]
            who = Participants(self.fixed_owner(pet_key), pet, vet_id)
            self.add_thread(self.gen.plan(pet.clinic_key), template, who)

    @staticmethod
    def fits(pet: PetState, chat: Chat) -> bool:
        needed = {c.record_kind for c in chat.citations if c.record_kind is not None}
        return pet.species in chat.species and needed <= set(pet.last_records)

    def add_chat(self, plan: ClinicPlan, owner: OwnerState, pet: PetState, chat: Chat, minutes: int) -> None:
        question = fill(chat.question, pet, owner)
        articles = self.gen.manifest["knowledgeArticles"]
        citations = [
            {"articleId": articles[c.article]}
            if c.article is not None
            else {"recordId": pet.last_records[str(c.record_kind)]}
            for c in chat.citations
        ]
        self.gen.output["assistantChats"].append(
            {
                "id": self.gen.ids.next("assistantChats"),
                "clinicId": self.gen.clinic_id(plan),
                "ownerId": owner.owner_id,
                "petId": pet.id,
                "title": question[:TITLE_LENGTH].rstrip(),
                "messages": [
                    {"role": "user", "content": question, "minutesAgo": minutes, "citations": []},
                    {
                        "role": "assistant",
                        "content": fill(chat.answer, pet, owner),
                        "minutesAgo": minutes - 1,
                        "citations": citations,
                    },
                ],
            }
        )

    def showcase_campaigns(self, plan: ClinicPlan, index: int) -> dict[str, Any]:
        name = self.gen.clinic_name(plan)
        sent = SENT_CAMPAIGNS[index % len(SENT_CAMPAIGNS)]
        days_ago = SHOWCASE_SENT_DAYS_AGO[index % len(SHOWCASE_SENT_DAYS_AGO)]
        days_ahead = SHOWCASE_SCHEDULED_DAYS_AHEAD[index % len(SHOWCASE_SCHEDULED_DAYS_AHEAD)]
        return {
            "clinicId": self.gen.clinic_id(plan),
            "createdBy": self.gen.managers_by_clinic[plan.key],
            "campaigns": [
                campaign_entry(
                    sent, name, plan.slug, "sent", daysAgo=days_ago, engagement=SHOWCASE_ENGAGEMENT
                ),
                campaign_entry(SCHEDULED_CAMPAIGN, name, plan.slug, "scheduled", daysAhead=days_ahead),
                campaign_entry(DRAFT_CAMPAIGN, name, plan.slug, "draft", daysAgo=DRAFT_DAYS_AGO),
            ],
        }

    def sandbox_campaigns(
        self, plan: ClinicPlan, created_by: str, template: CampaignTemplate
    ) -> dict[str, Any]:
        return {
            "clinicId": self.gen.clinic_id(plan),
            "createdBy": created_by,
            "campaigns": [
                campaign_entry(
                    template,
                    plan.name,
                    plan.slug,
                    "sent",
                    daysAgo=SANDBOX_SENT_DAYS_AGO,
                    engagement=SANDBOX_ENGAGEMENT,
                )
            ],
        }
