import asyncio
import hashlib
import json
import logging
import sys
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta
from typing import Any, Final, Literal, TextIO
from uuid import UUID, uuid5

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy.ext.asyncio import AsyncEngine

from documents.api.auth import documents_service_token
from documents.clients.upstream import Upstream
from documents.db.bootstrap import MIGRATIONS
from documents.db.repository import NewFile, file_by_id, insert_file, saved_letterhead
from documents.pdf.builders import (
    TEMPLATE_FILES,
    TemplateSpec,
    clinic_zone,
    letterhead_with_defaults,
    parse_instant,
    report_context,
    text,
)
from documents.pdf.render import render_pdf_async
from documents.settings import Settings
from petportal_service.clock import Clock, system_clock
from petportal_service.database import Database
from petportal_service.errors import ApiError

logger = logging.getLogger("documents.demo_seed")

type DemoFileKind = Literal["lab", "imaging", "vaccination"]

DEMO_FILE_NAMESPACE: Final = UUID("5d0c7a52-3f7e-4c1b-9a63-0d6f1c2b8e41")
UPLOADED_AFTER_START: Final = timedelta(hours=1)
UPLOADED_AFTER_END: Final = timedelta(minutes=30)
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


def demo_file_id(appointment_id: UUID, kind: DemoFileKind) -> UUID:
    return uuid5(DEMO_FILE_NAMESPACE, f"{appointment_id}:{kind}")


def document_title(kind: DemoFileKind, data: dict[str, Any]) -> str:
    if kind != "imaging":
        return SPECS[kind].name
    modalities = {
        str((record.get("data") or {}).get("modality"))
        for record in data.get("records") or []
        if record.get("kind") == "imaging"
    }
    return "X-ray report" if "xray" in modalities else SPECS[kind].name


def uploaded_at(data: dict[str, Any], fallback: datetime) -> datetime:
    appointment = data.get("appointment", {})
    ends = parse_instant(appointment.get("endsAt"))
    if ends is not None:
        return ends + UPLOADED_AFTER_END
    starts = parse_instant(appointment.get("startsAt"))
    return starts + UPLOADED_AFTER_START if starts is not None else fallback


async def render_document(
    engine: AsyncEngine, kind: DemoFileKind, data: dict[str, Any], today: datetime
) -> tuple[str, bytes]:
    clinic = data.get("clinic", {})
    pet_name = text(data.get("pet", {}).get("name"))
    title = document_title(kind, data)
    async with engine.connect() as connection:
        saved = await saved_letterhead(connection, UUID(str(clinic.get("id"))))
    letterhead = letterhead_with_defaults(saved, text(clinic.get("name")), text(clinic.get("address")))
    context = await report_context(data, SPECS[kind], today.date())
    context.update(title=f"{title}, {pet_name}", heading=title)
    return title, await render_pdf_async(TEMPLATE_FILES["visit_report"], letterhead, context)


async def planned_file(
    engine: AsyncEngine, file_id: UUID, entry: PlannedFile, data: dict[str, Any], now: datetime
) -> NewFile:
    created_at = uploaded_at(data, now)
    title, pdf = await render_document(engine, entry.kind, data, created_at)
    pet_name = text(data.get("pet", {}).get("name"))
    day = created_at.astimezone(clinic_zone(text(data.get("clinic", {}).get("timezone")))).date()
    return NewFile(
        id=file_id,
        clinic_id=UUID(str(data["clinic"]["id"])),
        pet_id=UUID(str(data["pet"]["id"])),
        appointment_id=entry.appointment_id,
        title=title,
        filename=f"{title} {pet_name} {day.isoformat()}.pdf",
        content_type="application/pdf",
        kind="pdf",
        sha256=hashlib.sha256(pdf).hexdigest(),
        data=pdf,
        preview=None,
        thumbnail=None,
        dicom_modality=None,
        dicom_body_part=None,
        dicom_study_date=None,
        uploaded_by_user_id=UUID(str(data["vet"]["id"])),
        uploaded_by_role="vet",
        created_at=created_at,
    )


async def seed_demo_files(
    engine: AsyncEngine, upstream: Upstream, plan: DemoFilePlan, clock: Clock = system_clock
) -> SeedSummary:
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
            if error.status != 404:
                raise
            logger.warning(
                "demo file skipped, no such appointment", extra={"appointmentId": str(entry.appointment_id)}
            )
            summary.missing += 1
            continue
        new = await planned_file(engine, file_id, entry, data, clock())
        async with engine.begin() as connection:
            await insert_file(connection, new)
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
        return await seed_demo_files(database.engine, upstream, plan, clock)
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
