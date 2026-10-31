from dataclasses import dataclass
from typing import Final

FIRST_NAMES: Final = (
    "Olivia",
    "Liam",
    "Emma",
    "Noah",
    "Ava",
    "Elijah",
    "Sophia",
    "Lucas",
    "Isabella",
    "Mason",
    "Mila",
    "Ethan",
    "Amelia",
    "Logan",
    "Harper",
    "James",
    "Evelyn",
    "Aiden",
    "Abigail",
    "Jackson",
    "Ella",
    "Sebastian",
    "Scarlett",
    "Mateo",
    "Grace",
    "Henry",
    "Chloe",
    "Owen",
    "Zoe",
    "Leo",
    "Nora",
    "Julian",
    "Lily",
    "Ezra",
    "Hannah",
    "Theo",
    "Layla",
    "Felix",
    "Ivy",
    "Jonas",
    "Clara",
    "Nikola",
    "Mira",
    "Luka",
    "Ana",
    "Marko",
    "Sara",
    "Petra",
    "Ines",
    "Tomas",
    "Hugo",
    "Elena",
    "Omar",
    "Priya",
    "Kenji",
    "Aisha",
    "Diego",
    "Freya",
    "Malik",
    "Yara",
)

LAST_NAMES: Final = (
    "Smith",
    "Johnson",
    "Brown",
    "Garcia",
    "Miller",
    "Davis",
    "Martinez",
    "Lopez",
    "Wilson",
    "Anderson",
    "Thomas",
    "Taylor",
    "Moore",
    "Jackson",
    "Martin",
    "Lee",
    "Thompson",
    "White",
    "Harris",
    "Clark",
    "Lewis",
    "Young",
    "Hall",
    "Allen",
    "King",
    "Wright",
    "Scott",
    "Green",
    "Baker",
    "Adams",
    "Nelson",
    "Hill",
    "Campbell",
    "Mitchell",
    "Roberts",
    "Carter",
    "Phillips",
    "Evans",
    "Turner",
    "Parker",
    "Petrovic",
    "Jovanovic",
    "Schneider",
    "Fischer",
    "Weber",
    "Becker",
    "Novak",
    "Horvat",
    "Kowalski",
    "Dubois",
    "Rossi",
    "Bianchi",
    "Silva",
    "Santos",
    "Nakamura",
    "Kim",
    "Patel",
    "Khan",
    "Hansen",
    "Jensen",
)

VET_FIRST_NAMES: Final = (
    "Hannah",
    "Daniel",
    "Sofia",
    "Marcus",
    "Elena",
    "Victor",
    "Amara",
    "Jakob",
    "Leila",
    "Oscar",
    "Rina",
    "Paul",
    "Greta",
    "Samuel",
)

VET_LAST_NAMES: Final = (
    "Lindqvist",
    "Okafor",
    "Moretti",
    "Brennan",
    "Vasquez",
    "Larsen",
    "Haddad",
    "Kerr",
    "Ibrahim",
    "Vogel",
    "Tanaka",
    "Duarte",
    "Feld",
    "Osei",
)

SPECIALTIES: Final = (
    "general",
    "surgery",
    "dentistry",
    "dermatology",
    "exotics",
    "cardiology",
    "internal medicine",
)

PET_NAMES: Final = (
    "Bella",
    "Charlie",
    "Milo",
    "Lucy",
    "Cooper",
    "Daisy",
    "Bailey",
    "Lola",
    "Teddy",
    "Sadie",
    "Oliver",
    "Molly",
    "Rocco",
    "Stella",
    "Bear",
    "Zoey",
    "Duke",
    "Penny",
    "Tucker",
    "Rosie",
    "Leo",
    "Coco",
    "Winston",
    "Nala",
    "Ollie",
    "Ruby",
    "Simba",
    "Maggie",
    "Oscar",
    "Willow",
    "Jasper",
    "Hazel",
    "Finn",
    "Pepper",
    "Loki",
    "Ginger",
    "Ziggy",
    "Mochi",
    "Biscuit",
    "Pumpkin",
    "Ghost",
    "Juniper",
    "Kiwi",
    "Olive",
    "Pickles",
    "Waffles",
    "Sunny",
    "Shadow",
    "Cleo",
    "Bruno",
)

SPECIES_WEIGHTS: Final = (("dog", 0.52), ("cat", 0.34), ("rabbit", 0.08), ("bird", 0.03), ("reptile", 0.03))

BREEDS: Final[dict[str, tuple[tuple[str, float, float], ...]]] = {
    "dog": (
        ("Labrador Retriever", 27.0, 36.0),
        ("German Shepherd", 25.0, 38.0),
        ("Golden Retriever", 25.0, 34.0),
        ("French Bulldog", 9.0, 13.0),
        ("Beagle", 9.0, 12.0),
        ("Dachshund", 7.0, 11.0),
        ("Border Collie", 14.0, 20.0),
        ("Cocker Spaniel", 12.0, 15.0),
        ("Mixed breed", 8.0, 30.0),
        ("Jack Russell Terrier", 6.0, 8.0),
    ),
    "cat": (
        ("Domestic Shorthair", 3.6, 5.5),
        ("Maine Coon", 5.5, 8.5),
        ("British Shorthair", 4.0, 7.0),
        ("Siamese", 3.0, 4.8),
        ("Ragdoll", 4.5, 7.5),
        ("Bengal", 3.6, 6.5),
    ),
    "rabbit": (("Holland Lop", 1.4, 2.0), ("Netherland Dwarf", 0.9, 1.2), ("Lionhead", 1.2, 1.7)),
    "bird": (("Budgerigar", 0.03, 0.04), ("Cockatiel", 0.08, 0.11), ("African Grey", 0.4, 0.55)),
    "reptile": (("Bearded Dragon", 0.35, 0.55), ("Leopard Gecko", 0.05, 0.08), ("Corn Snake", 0.7, 0.9)),
}

VACCINES: Final[dict[str, tuple[str, ...]]] = {
    "dog": ("Rabies", "DHPP", "Leptospirosis"),
    "cat": ("FVRCP", "Rabies"),
    "rabbit": ("RHDV2",),
    "bird": (),
    "reptile": (),
}


@dataclass(frozen=True)
class Medication:
    name: str
    dosage: str
    duration_days: int | None


@dataclass(frozen=True)
class Condition:
    reason: str
    diagnosis: str
    medications: tuple[Medication, ...]
    urgency: str
    follow_up_days: int | None


CONDITIONS: Final[dict[str, tuple[Condition, ...]]] = {
    "dog": (
        Condition(
            "Ear scratching",
            "Otitis externa",
            (Medication("Otic drops", "5 drops per ear twice daily", 7),),
            "soon",
            14,
        ),
        Condition(
            "Limping on front leg",
            "Soft tissue sprain",
            (Medication("Meloxicam", "0.1 mg/kg once daily", 5),),
            "soon",
            10,
        ),
        Condition(
            "Vomiting since yesterday",
            "Acute gastritis",
            (Medication("Maropitant", "2 mg/kg once daily", 3),),
            "urgent",
            None,
        ),
        Condition(
            "Itchy skin and hair loss",
            "Atopic dermatitis",
            (Medication("Oclacitinib", "0.5 mg/kg twice daily", 14),),
            "routine",
            28,
        ),
        Condition(
            "Bad breath",
            "Periodontal disease",
            (Medication("Chlorhexidine gel", "apply to gums daily", 14),),
            "routine",
            None,
        ),
        Condition(
            "Diarrhoea for three days",
            "Colitis",
            (Medication("Metronidazole", "15 mg/kg twice daily", 5),),
            "soon",
            None,
        ),
        Condition(
            "Coughing at night",
            "Kennel cough",
            (Medication("Doxycycline", "5 mg/kg twice daily", 10),),
            "soon",
            14,
        ),
        Condition("Lump on the side", "Lipoma", (), "routine", 90),
        Condition("Annual check-up", "Healthy, no findings", (), "routine", None),
        Condition(
            "Eye discharge",
            "Conjunctivitis",
            (Medication("Chloramphenicol eye drops", "1 drop three times daily", 7),),
            "soon",
            None,
        ),
    ),
    "cat": (
        Condition(
            "Straining to urinate",
            "Feline idiopathic cystitis",
            (Medication("Buprenorphine", "0.02 mg/kg three times daily", 4),),
            "urgent",
            7,
        ),
        Condition(
            "Not eating",
            "Dental resorption",
            (Medication("Meloxicam", "0.05 mg/kg once daily", 4),),
            "soon",
            14,
        ),
        Condition(
            "Vomiting hairballs",
            "Trichobezoar",
            (Medication("Hairball paste", "2 cm daily", 10),),
            "routine",
            None,
        ),
        Condition(
            "Sneezing and runny nose",
            "Upper respiratory infection",
            (Medication("Doxycycline", "5 mg/kg twice daily", 10),),
            "soon",
            None,
        ),
        Condition(
            "Weight loss",
            "Hyperthyroidism",
            (Medication("Methimazole", "2.5 mg twice daily", 30),),
            "soon",
            21,
        ),
        Condition("Annual check-up", "Healthy, no findings", (), "routine", None),
        Condition(
            "Scratching ears", "Ear mites", (Medication("Selamectin", "one pipette", 1),), "routine", 30
        ),
    ),
    "rabbit": (
        Condition(
            "Not eating since morning",
            "Gut stasis",
            (Medication("Metoclopramide", "0.5 mg/kg twice daily", 5),),
            "urgent",
            3,
        ),
        Condition("Overgrown teeth", "Molar spurs", (), "soon", 60),
        Condition("Annual check-up", "Healthy, no findings", (), "routine", None),
    ),
    "bird": (
        Condition("Feather plucking", "Behavioural feather damaging", (), "routine", 30),
        Condition("Wing clip and nail trim", "Healthy, no findings", (), "routine", None),
    ),
    "reptile": (
        Condition("Not shedding properly", "Dysecdysis", (), "routine", 21),
        Condition("Lethargy", "Low basking temperature", (), "soon", 14),
    ),
}

CHECKUP_REASONS: Final = ("Annual check-up", "Vaccination", "Weight check", "Nail trim", "Follow-up visit")

CANCEL_REASONS: Final = (
    "Travelling",
    "Pet is feeling better",
    "Work came up",
    "Booked the wrong day",
    "Moved to another clinic",
)

NOTES: Final = (
    "Owner reports good appetite and normal energy.",
    "Calm during examination, treats helped.",
    "Recommend switching to a senior diet.",
    "Owner asked about flea prevention, leaflet given.",
    "Nervous at the clinic, consider a pre-visit calming plan.",
    "Body condition score 5 of 9.",
    "Teeth cleaned, mild tartar remains.",
)


@dataclass(frozen=True)
class LabTest:
    name: str
    unit: str
    low: float
    high: float
    decimals: int


LAB_TESTS: Final = (
    LabTest("ALT", "U/L", 10, 125, 0),
    LabTest("Creatinine", "mg/dL", 0.5, 1.8, 1),
    LabTest("Glucose", "mg/dL", 70, 143, 0),
    LabTest("BUN", "mg/dL", 7, 27, 0),
    LabTest("Hematocrit", "%", 37, 55, 0),
    LabTest("White blood cells", "10^9/L", 5.5, 16.9, 1),
    LabTest("Total protein", "g/dL", 5.2, 8.2, 1),
)

IMAGING_BY_REASON: Final = (
    ("Limp", "xray", "Front limb", "No fracture; mild soft tissue swelling around the carpus."),
    ("Vomit", "xray", "Abdomen", "No foreign body; gas pattern within normal limits."),
    ("Cough", "xray", "Thorax", "Mild bronchial pattern; heart size normal."),
    ("Lump", "ultrasound", "Flank mass", "Well-defined subcutaneous mass, likely lipoma."),
    ("Lethargy", "ultrasound", "Abdomen", "Liver and spleen unremarkable; no free fluid."),
)

PROCEDURES: Final[dict[str, tuple[str, ...]]] = {
    "dog": ("Dental scale and polish", "Anal gland expression", "Wound cleaning and bandage"),
    "cat": ("Dental scale and polish", "Abscess lancing and flush"),
    "rabbit": ("Molar burring under sedation", "Nail trim"),
    "bird": ("Beak and nail trim",),
    "reptile": ("Retained shed removal",),
}

ALLERGIES: Final = (
    ("Penicillin", "Hives and facial swelling", "severe"),
    ("Chicken protein", "Itchy skin and ear inflammation", "moderate"),
    ("Flea saliva", "Hair loss over the lower back", "moderate"),
    ("Meloxicam", "Vomiting after the first dose", "moderate"),
    ("Grass pollen", "Seasonal itching of the paws", "mild"),
)
