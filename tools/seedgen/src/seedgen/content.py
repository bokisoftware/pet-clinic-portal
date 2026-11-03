from dataclasses import dataclass
from typing import Final

ALL_SPECIES: Final = frozenset({"dog", "cat", "rabbit", "bird", "reptile"})
DOGS_AND_CATS: Final = frozenset({"dog", "cat"})


@dataclass(frozen=True)
class Line:
    by: str
    text: str


@dataclass(frozen=True)
class Thread:
    subject: str
    species: frozenset[str]
    status: str
    lines: tuple[Line, ...]


def owner(text: str) -> Line:
    return Line("owner", text)


def vet(text: str) -> Line:
    return Line("vet", text)


THREADS: Final = (
    Thread(
        "Food after the dental clean",
        DOGS_AND_CATS,
        "closed",
        (
            owner("Hi, {pet} had the dental clean on Tuesday. When can we go back to dry food?"),
            vet(
                "Hi {owner}, soft food for three more days, then mix the dry food back in over the "
                "weekend. Call us if {pet} stops eating."
            ),
            owner("Thank you, will do."),
        ),
    ),
    Thread(
        "Repeat prescription",
        ALL_SPECIES,
        "closed",
        (
            owner("Could we get another month of {pet}'s tablets? We have five left."),
            vet("Of course. The prescription is ready to collect from tomorrow at 10."),
        ),
    ),
    Thread(
        "Small lump on the back",
        DOGS_AND_CATS,
        "open",
        (
            owner(
                "I found a small lump on {pet}'s back, about the size of a pea. It does not seem to "
                "hurt. Should I worry?"
            ),
            vet(
                "Most small lumps are harmless, but we like to check them. Could you book a short "
                "visit this week so we can take a look?"
            ),
            owner("I booked Thursday morning. Thanks."),
        ),
    ),
    Thread(
        "Flea treatment",
        DOGS_AND_CATS,
        "open",
        (
            owner("Which flea treatment do you recommend for {pet}? The one from the pet shop did not work."),
            vet(
                "Shop spot-ons are often weaker. We can give a monthly tablet at the next visit, or "
                "you can pick one up at reception."
            ),
        ),
    ),
    Thread(
        "Travelling abroad",
        DOGS_AND_CATS,
        "closed",
        (
            owner("We are travelling abroad next month. What does {pet} need?"),
            vet(
                "{pet} needs a valid rabies vaccination and a health certificate from us within ten "
                "days of travel. Book a visit about two weeks before you leave."
            ),
            owner("Great, I will book a visit for two weeks before we go."),
            vet("Perfect, see you then."),
        ),
    ),
    Thread(
        "Eating less than usual",
        ALL_SPECIES,
        "open",
        (
            owner(
                "{pet} has been eating about half the usual amount for two days. Still drinking and playing."
            ),
            owner("This morning {pet} ate a little more. Should we still come in?"),
        ),
    ),
    Thread(
        "Question about my invoice",
        ALL_SPECIES,
        "closed",
        (
            owner("I think the lab work was charged twice on the last invoice. Could you check?"),
            vet("You are right, sorry about that. We have corrected the invoice."),
            owner("Thanks for sorting it out so quickly."),
        ),
    ),
    Thread(
        "Weight plan",
        frozenset({"dog"}),
        "open",
        (
            vet(
                "Hi {owner}, here is the plan we discussed for {pet}: 10% less food, two short walks "
                "a day and a weigh-in every month."
            ),
            owner("Thanks. Is it fine to use green beans as treats?"),
            vet("Yes, plain green beans are a good low-calorie treat."),
        ),
    ),
    Thread(
        "Booster coming up",
        DOGS_AND_CATS | {"rabbit"},
        "open",
        (
            vet("Hi {owner}, {pet}'s booster is due next month. Would you like us to find a time?"),
            owner("Yes please. Any weekday morning works for us."),
        ),
    ),
    Thread(
        "Rest after the limp",
        frozenset({"dog"}),
        "open",
        (
            owner("How long should {pet} rest after the limp?"),
            vet("Two weeks of lead walks only, no running or jumping. We will check again at the follow-up."),
            owner("Understood."),
            owner("{pet} is already walking much better today."),
        ),
    ),
    Thread(
        "New phone number",
        ALL_SPECIES,
        "closed",
        (
            owner("Please note my new phone number for {pet}'s file: it is on my account now."),
            vet("Thanks, we have updated the file."),
        ),
    ),
    Thread(
        "Hay and pellets",
        frozenset({"rabbit"}),
        "open",
        (
            owner("How many pellets should {pet} get a day? The bag says a full cup."),
            vet(
                "That is too much for most rabbits. One tablespoon per kilo of body weight is plenty; "
                "hay should be most of the diet."
            ),
            owner("Good to know, we will cut back."),
        ),
    ),
    Thread(
        "Basking lamp",
        frozenset({"reptile"}),
        "open",
        (
            owner("Our basking lamp broke last night. Is one night without it a problem for {pet}?"),
            vet("One night is fine if the room is warm. Replace it today and keep the enclosure lid closed."),
        ),
    ),
    Thread(
        "Cage cleaning",
        frozenset({"bird"}),
        "closed",
        (
            owner("Which disinfectant is safe for {pet}'s cage?"),
            vet("Hot soapy water and a good rinse is enough. Avoid sprays with strong fumes near birds."),
            owner("Thank you!"),
        ),
    ),
)


@dataclass(frozen=True)
class Citation:
    article: str | None = None
    record_kind: str | None = None


@dataclass(frozen=True)
class Chat:
    species: frozenset[str]
    question: str
    answer: str
    citations: tuple[Citation, ...]


CHATS: Final = (
    Chat(
        frozenset({"dog"}),
        "Can {pet} eat grapes?",
        "No. Grapes and raisins can cause kidney failure in dogs, even in small amounts, and there is no "
        "safe dose. If {pet} eats any, call the clinic straight away, even if {pet} seems fine.",
        (Citation(article="toxicFoods"),),
    ),
    Chat(
        frozenset({"dog"}),
        "Is {pet} at a healthy weight?",
        "{pet}'s last weigh-in at the clinic is in the record below. A healthy dog has a visible waist "
        "and ribs you can feel without pressing. If the waist has gone, cutting the daily food by about "
        "10% and adding a second walk usually helps; the vet can check the body condition at the next visit.",
        (Citation(record_kind="weight"), Citation(article="dogWeight")),
    ),
    Chat(
        DOGS_AND_CATS,
        "How often should I treat {pet} for fleas and worms?",
        "Flea treatment works best every month, all year round, and worming every three months for most "
        "adult pets. Use a product made for {pet}'s species and weight; the clinic can recommend one.",
        (Citation(article="parasites"),),
    ),
    Chat(
        DOGS_AND_CATS,
        "When does {pet} need the next vaccination?",
        "{pet}'s last vaccination is in the record below, and core boosters are given once a year or "
        "every three years depending on the vaccine. The clinic sends a reminder when one is due.",
        (Citation(record_kind="vaccination"), Citation(article="coreVaccines")),
    ),
    Chat(
        frozenset({"cat"}),
        "{pet} keeps going to the litter box. Is that normal?",
        "Frequent trips with little urine can be a sign of a urinary problem, and in male cats a blockage "
        "is an emergency. If {pet} strains without producing urine, call the clinic now; otherwise book "
        "a visit in the next day or two.",
        (Citation(article="catUrinary"),),
    ),
    Chat(
        frozenset({"bird"}),
        "{pet} keeps pulling out feathers. What can we do at home?",
        "Feather plucking often starts with boredom, dry air or a change at home. {pet}'s blood results "
        "from the last visit are in the record below, and the vet will go through them with you. At home, "
        "offer foraging toys, a daily mist spray and 10 to 12 hours of quiet darkness at night, and book a "
        "recheck if bald patches spread.",
        (Citation(record_kind="lab"),),
    ),
    Chat(
        frozenset({"rabbit"}),
        "{pet} has not eaten since this morning. What should I do?",
        "A rabbit that stops eating for more than a few hours needs a vet the same day, because the gut "
        "slows down quickly. Offer fresh hay and greens, keep {pet} warm and call the clinic now.",
        (Citation(article="rabbitGutStasis"),),
    ),
)


@dataclass(frozen=True)
class CampaignTemplate:
    name: str
    subject: str
    body: str
    cta_label: str
    audience: dict[str, object]


SENT_CAMPAIGNS: Final = (
    CampaignTemplate(
        "Dental health month",
        "Free dental check for {clinic} patients this month",
        "Bad breath, red gums and dropping food are often the first signs of a sore mouth.\n\n"
        "Our vets check teeth for free at any visit this month. Book a time that suits you and bring "
        "any questions about brushing or dental chews.",
        "Book a dental check",
        {},
    ),
    CampaignTemplate(
        "Flea and tick reminder",
        "Fleas are active all year",
        "Warm homes keep fleas going in every season, and ticks are out on any mild day.\n\n"
        "A monthly treatment keeps your pet and your home free of them. Ask us which product suits "
        "your pet at the next visit.",
        "Book a visit",
        {"species": ["dog", "cat"]},
    ),
)

SCHEDULED_CAMPAIGN: Final = CampaignTemplate(
    "Vaccinations due",
    "Your pet's vaccination is due soon",
    "Our records show a vaccination coming up for your pet.\n\n"
    "Boosters keep the protection going. Book a short visit and we will check everything else while "
    "you are here.",
    "Book the vaccination",
    {"vaccinationDue": True},
)

DRAFT_CAMPAIGN: Final = CampaignTemplate(
    "We miss you",
    "It has been a while since your last visit",
    "A yearly check-up catches small problems before they become big ones.\n\n"
    "Book a check-up and we will look at weight, teeth, skin and vaccinations in one visit.",
    "Book a check-up",
    {"noVisitForMonths": 12},
)

SANDBOX_CAMPAIGN: Final = CampaignTemplate(
    "Senior pet check-ups",
    "A check-up for your older pet",
    "Older pets hide stiff joints, sore teeth and weight changes well.\n\n"
    "Book a check-up and we will look at weight, joints and teeth, and plan the next vaccinations.",
    "Book a check-up",
    {},
)

SANDBOX_CHAT: Final = Chat(
    frozenset({"dog"}),
    "{pet} seems hungrier lately. Should I worry?",
    "{pet} weighed in about 10% heavier at the last visit than over the past year (the weight record "
    "below). A bigger appetite with quick weight gain is worth a closer look: the vet asked for a recheck "
    "in four weeks, and you can book sooner if {pet} also drinks more than usual or seems tired.",
    (Citation(record_kind="weight"), Citation(article="dogWeight")),
)
