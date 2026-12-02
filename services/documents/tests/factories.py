import io
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

import jwt
import numpy as np
from PIL import Image
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, SecondaryCaptureImageStorage, generate_uid
from pypdf import PdfWriter

from documents.upstream.schemas import Invoice, ReportData
from petportal_service.contracts.billing import InvoiceDetailResponse

NOW = datetime(2026, 11, 1, 9, 0, tzinfo=UTC)
CLINIC_ID = UUID("0c000000-0000-4000-8000-000000000001")
OTHER_CLINIC_ID = UUID("0c000000-0000-4000-8000-000000000002")
OWNER_USER_ID = UUID("0e000000-0000-4000-8000-000000000001")
OTHER_OWNER_USER_ID = UUID("0e000000-0000-4000-8000-000000000009")
VET_USER_ID = UUID("0e000000-0000-4000-8000-000000000002")
PET_ID = UUID("0b000000-0000-4000-8000-000000000001")
APPOINTMENT_ID = UUID("0a000000-0000-4000-8000-000000000001")
JWT_SECRET = "test-secret-that-is-long-enough-for-hs256"
CONTRACTS_DIR = Path(__file__).resolve().parents[3] / "contracts" / "events"


class FakeClock:
    def __init__(self, now: datetime = NOW) -> None:
        self.now = now

    def __call__(self) -> datetime:
        return self.now

    def advance(self, delta: timedelta) -> None:
        self.now += delta


def token(
    role: str,
    *,
    sub: UUID | str = VET_USER_ID,
    clinic_id: UUID | None = CLINIC_ID,
    secret: str = JWT_SECRET,
    expires_in: int = 900,
    demo: str | None = None,
) -> str:
    issued = int(time.time())
    claims: dict[str, Any] = {"sub": str(sub), "role": role, "iat": issued, "exp": issued + expires_in}
    if clinic_id is not None:
        claims["clinicId"] = str(clinic_id)
    if demo is not None:
        claims["demo"] = demo
    return jwt.encode(claims, secret, algorithm="HS256")


def bearer(role: str, **kwargs: Any) -> dict[str, str]:
    return {"authorization": f"Bearer {token(role, **kwargs)}"}


def vet(clinic_id: UUID = CLINIC_ID) -> dict[str, str]:
    return bearer("vet", clinic_id=clinic_id)


def owner(sub: UUID = OWNER_USER_ID) -> dict[str, str]:
    return bearer("owner", sub=sub)


def admin() -> dict[str, str]:
    return bearer("admin", clinic_id=None, sub=uuid4())


def demo_admin(clinic_id: UUID = CLINIC_ID) -> dict[str, str]:
    return bearer("admin", clinic_id=clinic_id, sub=VET_USER_ID, demo="demo-session")


def envelope(
    event_type: str,
    subject: UUID,
    data: dict[str, Any],
    *,
    time: datetime = NOW,
    event_id: UUID | None = None,
) -> dict[str, Any]:
    return {
        "specversion": "1.0",
        "id": str(event_id or uuid4()),
        "source": "/petportal/api",
        "type": event_type,
        "time": time.isoformat().replace("+00:00", "Z"),
        "subject": str(subject),
        "datacontenttype": "application/json",
        "data": data,
    }


def pet_event(
    *,
    pet_id: UUID = PET_ID,
    clinic_id: UUID = CLINIC_ID,
    owner_user_id: UUID = OWNER_USER_ID,
    name: str = "Max",
    kind: str = "created",
    time: datetime = NOW,
    archived_at: str | None = None,
) -> dict[str, Any]:
    return envelope(
        f"petportal.pet.{kind}.v1",
        pet_id,
        {
            "petId": str(pet_id),
            "clinicId": str(clinic_id),
            "ownerId": str(uuid4()),
            "ownerUserId": str(owner_user_id),
            "name": name,
            "species": "dog",
            "breed": None,
            "sex": "male",
            "birthDate": None,
            "archivedAt": archived_at,
        },
        time=time,
    )


def appointment_event(
    *,
    appointment_id: UUID = APPOINTMENT_ID,
    pet_id: UUID = PET_ID,
    clinic_id: UUID = CLINIC_ID,
    status: str = "completed",
    clinic_name: str | None = "North Paws",
    time: datetime = NOW,
) -> dict[str, Any]:
    data: dict[str, Any] = {
        "appointmentId": str(appointment_id),
        "clinicId": str(clinic_id),
        "clinicTimezone": "Europe/Berlin",
        "petId": str(pet_id),
        "ownerUserId": str(OWNER_USER_ID),
        "vetUserId": str(VET_USER_ID),
        "startsAt": "2026-11-02T09:30:00Z",
        "status": status,
    }
    if clinic_name is not None:
        data["clinicName"] = clinic_name
    return envelope(f"petportal.appointment.{status}.v1", appointment_id, data, time=time)


def image_bytes(fmt: str = "PNG", size: tuple[int, int] = (2400, 1200)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (30, 120, 100)).save(buffer, format=fmt)
    return buffer.getvalue()


def dicom_bytes(
    *,
    photometric: str = "MONOCHROME2",
    frames: int = 1,
    rgb: bool = False,
    window: tuple[float, float] | None = (500.0, 1000.0),
    with_pixels: bool = True,
    study_date: str = "20261030",
) -> bytes:
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = SecondaryCaptureImageStorage
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    dataset = Dataset()
    dataset.file_meta = meta
    dataset.SOPClassUID = SecondaryCaptureImageStorage
    dataset.SOPInstanceUID = meta.MediaStorageSOPInstanceUID
    dataset.Modality = "DX"
    dataset.BodyPartExamined = "CHEST"
    dataset.StudyDate = study_date
    if with_pixels:
        dataset.Rows = 64
        dataset.Columns = 48
        dataset.BitsAllocated = 8 if rgb else 16
        dataset.BitsStored = 8 if rgb else 12
        dataset.HighBit = 7 if rgb else 11
        dataset.PixelRepresentation = 0
        dataset.SamplesPerPixel = 3 if rgb else 1
        dataset.PhotometricInterpretation = "RGB" if rgb else photometric
        if rgb:
            dataset.PlanarConfiguration = 0
            pixels = np.full((64, 48, 3), 120, dtype=np.uint8)
        else:
            pixels = np.tile(np.linspace(0, 4000, 48, dtype=np.uint16), (frames, 64, 1))
            if frames == 1:
                pixels = pixels[0]
        if frames > 1:
            dataset.NumberOfFrames = frames
        if window is not None:
            dataset.WindowCenter = window[0]
            dataset.WindowWidth = window[1]
        dataset.PixelData = pixels.tobytes()
    buffer = io.BytesIO()
    dataset.save_as(buffer, enforce_file_format=True)
    return buffer.getvalue()


def billing_invoice(**over: Any) -> dict[str, Any]:
    invoice: dict[str, Any] = {
        "id": "1c000000-0000-4000-8000-000000000001",
        "number": "INV-2026-0042",
        "status": "paid",
        "clinicId": str(CLINIC_ID),
        "clinicName": "North Paws",
        "petId": str(PET_ID),
        "petName": "Max",
        "ownerUserId": str(OWNER_USER_ID),
        "appointmentId": str(APPOINTMENT_ID),
        "followUpOfInvoiceId": None,
        "serviceDate": "2026-11-02",
        "totalCents": 6000,
        "currency": "EUR",
        "createdAt": "2026-11-02T10:00:00Z",
        "issuedAt": "2026-11-02T12:00:00Z",
        "paidAt": "2026-11-03T08:00:00Z",
        "voidedAt": None,
        "lines": [
            {
                "id": str(uuid4()),
                "code": "CONSULT",
                "description": "Consultation",
                "quantity": 1,
                "unitPriceCents": 4500,
                "totalCents": 4500,
            },
            {
                "id": str(uuid4()),
                "code": "MEDICATION",
                "description": "Meloxicam",
                "quantity": 1,
                "unitPriceCents": 1500,
                "totalCents": 1500,
            },
        ],
        "payment": {
            "id": str(uuid4()),
            "method": "card",
            "reference": "pi_123",
            "amountCents": 6000,
            "currency": "EUR",
            "paidAt": "2026-11-03T08:00:00Z",
        },
    }
    invoice.update(over)
    return invoice


def report_data(**over: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "appointment": {
            "id": str(APPOINTMENT_ID),
            "startsAt": "2026-11-02T09:30:00.000Z",
            "endsAt": "2026-11-02T10:00:00.000Z",
            "status": "completed",
            "reason": "Limping on the front leg",
            "triageNote": "No red flags in the description.",
        },
        "clinic": {
            "id": str(CLINIC_ID),
            "name": "North Paws",
            "address": "12 Birch Street, Berlin",
            "timezone": "Europe/Berlin",
        },
        "pet": {
            "id": str(PET_ID),
            "name": "Max",
            "species": "dog",
            "breed": "Labrador",
            "sex": "male",
            "birthDate": None,
            "microchip": "985112010000001",
        },
        "owner": {
            "id": str(uuid4()),
            "userId": str(OWNER_USER_ID),
            "displayName": "Mia Walker",
            "email": "mia@test.com",
            "phone": "+49 30 1",
        },
        "vet": {"id": str(VET_USER_ID), "displayName": "Dr. Ann James"},
        "records": [
            {
                "kind": "visit",
                "occurredAt": "2026-11-02T09:40:00.000Z",
                "data": {
                    "diagnosis": "Soft tissue sprain",
                    "medications": [{"name": "Meloxicam", "dosage": "once daily", "durationDays": 5}],
                    "followUpAt": "2026-11-12",
                },
                "summary": "Max has a mild sprain.",
            },
            {
                "kind": "medication",
                "occurredAt": "2026-11-02T09:41:00.000Z",
                "data": {"name": "Gabapentin", "dosage": "at night"},
                "summary": None,
            },
            {
                "kind": "vaccination",
                "occurredAt": "2026-11-02T09:42:00.000Z",
                "data": {"vaccine": "Rabies", "nextDueAt": "2027-11-02"},
                "summary": None,
            },
            {
                "kind": "lab",
                "occurredAt": "2026-11-02T09:43:00.000Z",
                "data": {
                    "test": "ALT",
                    "result": "142",
                    "unit": "U/L",
                    "referenceRange": "10-125",
                    "flag": "high",
                },
                "summary": None,
            },
            {
                "kind": "imaging",
                "occurredAt": "2026-11-02T09:44:00.000Z",
                "data": {"modality": "xray", "region": "Front limb", "findings": "No fracture."},
                "summary": None,
            },
            {
                "kind": "procedure",
                "occurredAt": "2026-11-02T09:45:00.000Z",
                "data": {"procedure": "Bandage", "notes": "Change in 3 days"},
                "summary": None,
            },
            {
                "kind": "weight",
                "occurredAt": "2026-11-02T09:46:00.000Z",
                "data": {"kg": 31.2},
                "summary": None,
            },
            {
                "kind": "note",
                "occurredAt": "2026-11-02T09:47:00.000Z",
                "data": {"text": "Calm on the table."},
                "summary": None,
            },
            {
                "kind": "allergy",
                "occurredAt": "2026-11-02T09:48:00.000Z",
                "data": {"substance": "Penicillin", "reaction": "Hives", "severity": "severe"},
                "summary": None,
            },
        ],
    }
    data.update(over)
    return data


def typed_report(**over: Any) -> ReportData:
    return ReportData.model_validate(report_data(**over))


def typed_invoice(**over: Any) -> Invoice:
    return InvoiceDetailResponse.model_validate(billing_invoice(**over))


def pdf_bytes(script: str | None = None) -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    if script is not None:
        writer.add_js(script)
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()
