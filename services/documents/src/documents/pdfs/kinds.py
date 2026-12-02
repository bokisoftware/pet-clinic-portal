from typing import Literal

type TemplateKind = Literal["visit_report", "invoice"]


type TemplateSection = Literal[
    "reason",
    "visit",
    "summary",
    "medications",
    "vaccinations",
    "labs",
    "imaging",
    "procedures",
    "weights",
    "notes",
    "lines",
    "payment",
]
