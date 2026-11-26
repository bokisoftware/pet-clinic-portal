import asyncio
import hashlib
import json
import logging
import sys
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta
from http import HTTPStatus
from importlib.resources import files
from typing import Final, Literal, TextIO
from uuid import UUID, uuid5

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy.ext.asyncio import AsyncEngine

from documents.api.auth import documents_service_token
from documents.clients.models import ImagingRecord, ReportData
from documents.clients.upstream import Upstream
from documents.db.bootstrap import MIGRATIONS
from documents.db.repository import NewFile, file_by_id, insert_file, saved_letterhead
from documents.files.storage import read_upload
from documents.pdf.builders import TEMPLATE_FILES, TemplateSpec, clinic_zone, letterhead_with_defaults
from documents.pdf.render import render_pdf_async
from documents.pdf.report import report_context
from documents.settings import Settings
from petportal_service.clock import Clock, system_clock
from petportal_service.database import Database
from petportal_service.errors import ApiError

logger = logging.getLogger("documents.demo_seed")

type DemoFileKind = Literal["lab", "imaging", "vaccination"]

DEMO_FILE_NAMESPACE: Final = UUID("5d0c7a52-3f7e-4c1b-9a63-0d6f1c2b8e41")
UPLOADED_AFTER_START: Final = timedelta(hours=1)
UPLOADED_AFTER_END: Final = timedelta(minutes=30)
XRAY_IMAGES: Final = 5
EXIT_UPSTREAM_FAILED: Final = 1
EXIT_BAD_PLAN: Final = 2
CLOSING: Final = "If you have questions about this document, message us in the portal.\n\n{{ vet.name }}"

SPECS: Final[dict[DemoFileKind, TemplateSpec]] = {
    "lab": TemplateSpec(
        name="Lab results",
        intro="Laboratory results for {{ pet.name }} from the visit below. Values outside the reference "
        "range are flagged.",
        closing=CLOSING,
        sections=("reason", "labs"),
    ),
    "imaging": TemplateSpec(
        name="Imaging report",
        intro="Imaging findings for {{ pet.name }} from the visit below.",
        closing=CLOSING,
        sections=("reason", "imaging"),
    ),
    "vaccination": TemplateSpec(
        name="Vaccination certificate",
        intro="This certifies that {{ pet.name }} was vaccinated at {{ clinic.name }} on the date above "
        "with the vaccines listed below.",
        closing="{{ vet.name }}, {{ clinic.name }}",
        sections=("vaccinations",),
    ),
}


class PlannedFile(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    appointment_id: UUID = Field(alias="appointmentId")
    kind: DemoFileKind


class DemoFilePlan(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    files: list[PlannedFile]


@dataclass(slots=True)
class SeedSummary:
    created: int = 0
    skipped: int = 0
    missing: int = 0


def demo_file_id(appointment_id: UUID, kind: DemoFileKind | Literal["xray"]) -> UUID:
    return uuid5(DEMO_FILE_NAMESPACE, f"{appointment_id}:{kind}")


def xray_image(appointment_id: UUID) -> bytes:
    number = appointment_id.int % XRAY_IMAGES + 1
    return files("documents.demo_seed").joinpath("assets", f"xray-{number}.jpg").read_bytes()


async def xray_file(file_id: UUID, entry: PlannedFile, data: ReportData) -> NewFile:
    created_at = uploaded_at(data)
    image = xray_image(entry.appointment_id)
    read = await read_upload(image)
    day = created_at.astimezone(clinic_zone(data.clinic.timezone)).date()
    return NewFile(
        id=file_id,
        clinic_id=data.clinic.id,
        pet_id=data.pet.id,
        appointment_id=entry.appointment_id,
        title="X-ray",
        filename=f"X-ray {data.pet.name} {day.isoformat()}.jpg",
        content_type=read.content_type,
        kind=read.kind,
        sha256=hashlib.sha256(image).hexdigest(),
        data=image,
        preview=read.rendered.preview,
        thumbnail=read.rendered.thumbnail,
        dicom_modality=None,
        dicom_body_part=None,
        dicom_study_date=None,
        uploaded_by_user_id=data.vet.id,
        uploaded_by_role="vet",
        created_at=created_at,
    )


def document_title(kind: DemoFileKind, data: ReportData) -> str:
    if kind != "imaging":
        return SPECS[kind].name
    modalities = {record.data.modality for record in data.records if isinstance(record, ImagingRecord)}
    return "X-ray report" if "xray" in modalities else SPECS[kind].name


def has_xray(data: ReportData) -> bool:
    return any(
        isinstance(record, ImagingRecord) and record.data.modality == "xray" for record in data.records
    )


def uploaded_at(data: ReportData) -> datetime:
    appointment = data.appointment
    if appointment.ends_at is not None:
        return appointment.ends_at + UPLOADED_AFTER_END
    return appointment.starts_at + UPLOADED_AFTER_START


async def render_document(
    engine: AsyncEngine, kind: DemoFileKind, data: ReportData, today: datetime
) -> tuple[str, bytes]:
    clinic = data.clinic
    title = document_title(kind, data)
    async with engine.connect() as connection:
        saved = await saved_letterhead(connection, clinic.id)
    letterhead = letterhead_with_defaults(saved, clinic.name, clinic.address)
    context = await report_context(data, SPECS[kind], today.date())
    context.update(title=f"{title}, {data.pet.name}", heading=title)
    return title, await render_pdf_async(TEMPLATE_FILES["visit_report"], letterhead, context)


async def planned_file(engine: AsyncEngine, file_id: UUID, entry: PlannedFile, data: ReportData) -> NewFile:
    created_at = uploaded_at(data)
    title, pdf = await render_document(engine, entry.kind, data, created_at)
    day = created_at.astimezone(clinic_zone(data.clinic.timezone)).date()
    return NewFile(
        id=file_id,
        clinic_id=data.clinic.id,
        pet_id=data.pet.id,
        appointment_id=entry.appointment_id,
        title=title,
        filename=f"{title} {data.pet.name} {day.isoformat()}.pdf",
        content_type="application/pdf",
        kind="pdf",
        sha256=hashlib.sha256(pdf).hexdigest(),
        data=pdf,
        preview=None,
        thumbnail=None,
        dicom_modality=None,
        dicom_body_part=None,
        dicom_study_date=None,
        uploaded_by_user_id=data.vet.id,
        uploaded_by_role="vet",
        created_at=created_at,
    )


async def seed_demo_files(engine: AsyncEngine, upstream: Upstream, plan: DemoFilePlan) -> SeedSummary:
    summary = SeedSummary()
    for entry in plan.files:
        file_id = demo_file_id(entry.appointment_id, entry.kind)
        async with engine.connect() as connection:
            existing = await file_by_id(connection, file_id)
        if existing is not None:
            summary.skipped += 1
            continue
        try:
            data = await upstream.report_data(entry.appointment_id)
        except ApiError as error:
            if error.status != HTTPStatus.NOT_FOUND:
                raise
            logger.warning(
                "demo file skipped, no such appointment", extra={"appointmentId": str(entry.appointment_id)}
            )
            summary.missing += 1
            continue
        new = await planned_file(engine, file_id, entry, data)
        async with engine.begin() as connection:
            await insert_file(connection, new)
            if entry.kind == "imaging" and has_xray(data):
                await insert_file(
                    connection, await xray_file(demo_file_id(entry.appointment_id, "xray"), entry, data)
                )
        summary.created += 1
    return summary


async def run(
    settings: Settings,
    plan: DemoFilePlan,
    clock: Clock = system_clock,
    transport: httpx.AsyncBaseTransport | None = None,
) -> SeedSummary:
    database = Database(settings.database_url, MIGRATIONS, settings.database_connect_timeout_seconds)
    secret = settings.jwt_secret.get_secret_value()
    upstream = Upstream(
        settings.api_base_url,
        settings.billing_base_url,
        lambda: documents_service_token(secret, int(clock().timestamp())),
        settings.upstream_timeout_seconds,
        transport,
    )
    try:
        await asyncio.to_thread(database.prepare)
        return await seed_demo_files(database.engine, upstream, plan)
    finally:
        await upstream.close()
        await database.dispose()


def main(source: TextIO | None = None, settings: Settings | None = None) -> int:
    logging.basicConfig(level=logging.INFO, stream=sys.stderr)
    try:
        plan = DemoFilePlan.model_validate_json((source or sys.stdin).read())
    except ValidationError as error:
        print(f"demo-files plan is invalid: {error}", file=sys.stderr)
        return EXIT_BAD_PLAN
    try:
        summary = asyncio.run(run(settings or Settings(), plan))
    except ApiError as error:
        print(f"demo files not seeded: {error.message} ({error.status})", file=sys.stderr)
        return EXIT_UPSTREAM_FAILED
    print(json.dumps(asdict(summary)))
    return 0
