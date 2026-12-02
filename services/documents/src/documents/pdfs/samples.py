from typing import Final

from documents.pdfs.builders import FALLBACK_TIMEZONE, PLACEHOLDER_CLINIC_NAME
from documents.upstream.schemas import Invoice, ReportData
from petportal_service.contracts.billing import InvoiceDetailResponse

SAMPLE_ID: Final = "00000000-0000-4000-8000-000000000000"


SAMPLE_REPORT: Final = ReportData.model_validate(
    {
        "appointment": {
            "startsAt": "2026-11-02T09:30:00Z",
            "reason": "Limping on the front leg since the weekend",
            "triageNote": "No red flags in the description.",
        },
        "clinic": {
            "id": SAMPLE_ID,
            "name": PLACEHOLDER_CLINIC_NAME,
            "address": "",
            "timezone": FALLBACK_TIMEZONE,
        },
        "pet": {
            "id": SAMPLE_ID,
            "name": "Max",
            "species": "dog",
            "breed": "Labrador Retriever",
            "microchip": "985112010000001",
        },
        "owner": {"userId": SAMPLE_ID, "displayName": "Mia Walker"},
        "vet": {"id": SAMPLE_ID, "displayName": "Dr. Ann James"},
        "records": [
            {
                "kind": "visit",
                "occurredAt": "2026-11-02T09:40:00Z",
                "data": {
                    "diagnosis": "Soft tissue sprain, left carpus",
                    "medications": [
                        {"name": "Meloxicam", "dosage": "0.1 mg/kg once daily with food", "durationDays": 5}
                    ],
                    "followUpAt": "2026-11-12",
                },
                "summary": "Max has a mild sprain. Rest him for a week and give the pain relief with food.",
            },
            {
                "kind": "imaging",
                "occurredAt": "2026-11-02T09:45:00Z",
                "data": {"modality": "xray", "region": "Front limb", "findings": "No fracture."},
            },
            {
                "kind": "lab",
                "occurredAt": "2026-11-02T09:50:00Z",
                "data": {
                    "test": "ALT",
                    "result": "142",
                    "unit": "U/L",
                    "referenceRange": "10-125",
                    "flag": "high",
                },
            },
            {"kind": "weight", "occurredAt": "2026-11-02T09:35:00Z", "data": {"kg": 31.2}},
            {"kind": "note", "occurredAt": "2026-11-02T09:55:00Z", "data": {"text": "Calm on the table."}},
        ],
    }
)


def sample_line(description: str, cents: int) -> dict[str, object]:
    return {
        "id": SAMPLE_ID,
        "description": description,
        "quantity": 1,
        "unitPriceCents": cents,
        "totalCents": cents,
    }


SAMPLE_INVOICE: Final[Invoice] = InvoiceDetailResponse.model_validate(
    {
        "id": SAMPLE_ID,
        "number": "INV-2026-0001",
        "status": "issued",
        "clinicId": SAMPLE_ID,
        "clinicName": PLACEHOLDER_CLINIC_NAME,
        "petId": SAMPLE_ID,
        "petName": "Max",
        "ownerUserId": SAMPLE_ID,
        "appointmentId": SAMPLE_ID,
        "serviceDate": "2026-11-02",
        "totalCents": 10500,
        "currency": "EUR",
        "createdAt": "2026-11-02T11:00:00Z",
        "issuedAt": "2026-11-02T12:00:00Z",
        "lines": [
            sample_line("Consultation", 4500),
            sample_line("Meloxicam", 1500),
            sample_line("Imaging", 4500),
        ],
        "payment": None,
    }
)
