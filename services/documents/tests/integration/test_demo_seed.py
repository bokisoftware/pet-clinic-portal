import io
import json
import runpy
import sys
from datetime import UTC, datetime
from uuid import UUID

import httpx
import pytest
import sqlalchemy as sa
from pypdf import PdfReader
from sqlalchemy.ext.asyncio import AsyncEngine

from documents.clients.upstream import Upstream
from documents.db.tables import files
from documents.demo_seed import DemoFilePlan, demo_file_id, main, run, seed_demo_files
from petportal_service.errors import ApiError
from tests.factories import APPOINTMENT_ID, CLINIC_ID, PET_ID, VET_USER_ID, FakeClock, report_data
from tests.integration.conftest import Upstreams, settings_for

MISSING_APPOINTMENT = UUID("0a000000-0000-4000-8000-0000000000ff")
REPORT_PATH = "/api/v1/internal/appointments/"


def plan(*entries: tuple[UUID, str]) -> DemoFilePlan:
    return DemoFilePlan.model_validate(
        {"files": [{"appointmentId": str(appointment), "kind": kind} for appointment, kind in entries]}
    )


def upstream_for(upstreams: Upstreams) -> Upstream:
    return Upstream(
        "http://api.test", "http://billing.test", lambda: "token", 5, httpx.MockTransport(upstreams.handle)
    )


def text_of(pdf: bytes) -> str:
    return "\n".join(page.extract_text() for page in PdfReader(io.BytesIO(pdf)).pages).lower()


async def stored(engine: AsyncEngine) -> dict[str, sa.Row[tuple[object, ...]]]:
    async with engine.connect() as connection:
        rows = (await connection.execute(sa.select(files))).all()
    return {str(row.title): row for row in rows}


async def test_seeds_one_pdf_per_kind_and_skips_them_the_second_time(engine: AsyncEngine) -> None:
    upstreams = Upstreams()
    upstreams.json(REPORT_PATH, report_data())
    wanted = plan((APPOINTMENT_ID, "lab"), (APPOINTMENT_ID, "imaging"), (APPOINTMENT_ID, "vaccination"))
    upstream = upstream_for(upstreams)

    first = await seed_demo_files(engine, upstream, wanted, FakeClock())
    second = await seed_demo_files(engine, upstream, wanted, FakeClock())
    await upstream.close()

    assert (first.created, first.skipped, first.missing) == (3, 0, 0)
    assert (second.created, second.skipped, second.missing) == (0, 3, 0)
    rows = await stored(engine)
    assert sorted(rows) == ["Lab results", "Vaccination certificate", "X-ray report"]
    lab = rows["Lab results"]
    assert lab.id == demo_file_id(APPOINTMENT_ID, "lab")
    assert lab.filename == "Lab results Max 2026-11-02.pdf"
    assert (lab.clinic_id, lab.pet_id, lab.appointment_id) == (CLINIC_ID, PET_ID, APPOINTMENT_ID)
    assert (lab.uploaded_by_user_id, lab.uploaded_by_role) == (VET_USER_ID, "vet")
    assert (lab.kind, lab.content_type, lab.preview) == ("pdf", "application/pdf", None)
    assert lab.created_at == datetime(2026, 11, 2, 10, 30, tzinfo=UTC)
    lab_text = text_of(bytes(lab.data))
    assert "lab results" in lab_text and "alt" in lab_text and "rabies" not in lab_text
    certificate = text_of(bytes(rows["Vaccination certificate"].data))
    assert "this certifies that max" in certificate and "rabies" in certificate and "alt" not in certificate
    xray = text_of(bytes(rows["X-ray report"].data))
    assert "no fracture" in xray and "rabies" not in xray


async def test_a_missing_appointment_is_skipped_and_the_rest_seeded(engine: AsyncEngine) -> None:
    upstreams = Upstreams()
    upstreams.json(f"{REPORT_PATH}{MISSING_APPOINTMENT}", {"message": "gone"}, status=404)
    upstreams.json(REPORT_PATH, report_data())
    upstream = upstream_for(upstreams)

    summary = await seed_demo_files(
        engine, upstream, plan((MISSING_APPOINTMENT, "lab"), (APPOINTMENT_ID, "lab")), FakeClock()
    )
    await upstream.close()

    assert (summary.created, summary.missing) == (1, 1)
    assert list(await stored(engine)) == ["Lab results"]


async def test_an_upstream_failure_stops_the_seed(engine: AsyncEngine) -> None:
    upstreams = Upstreams()
    upstreams.json(REPORT_PATH, {"message": "down"}, status=500)
    upstream = upstream_for(upstreams)

    with pytest.raises(ApiError) as raised:
        await seed_demo_files(engine, upstream, plan((APPOINTMENT_ID, "lab")), FakeClock())
    await upstream.close()

    assert raised.value.status == 502
    assert await stored(engine) == {}


async def test_run_bootstraps_the_database_and_seeds(engine: AsyncEngine, database_url: str) -> None:
    upstreams = Upstreams()
    upstreams.json(REPORT_PATH, report_data())

    summary = await run(
        settings_for(database_url),
        plan((APPOINTMENT_ID, "vaccination")),
        FakeClock(),
        httpx.MockTransport(upstreams.handle),
    )

    assert summary.created == 1
    assert upstreams.requests[0].headers["authorization"].startswith("Bearer ")


def test_main_prints_a_summary(database_url: str, capsys: pytest.CaptureFixture[str]) -> None:
    code = main(io.StringIO('{"files": []}'), settings_for(database_url))

    assert code == 0
    assert json.loads(capsys.readouterr().out) == {"created": 0, "skipped": 0, "missing": 0}


def test_main_fails_when_the_api_cannot_be_reached(database_url: str) -> None:
    settings = settings_for(database_url, api_base_url="http://127.0.0.1:9", upstream_timeout_seconds=2)
    plan_text = json.dumps({"files": [{"appointmentId": str(MISSING_APPOINTMENT), "kind": "lab"}]})

    assert main(io.StringIO(plan_text), settings) == 1


def test_main_rejects_an_invalid_plan(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(sys, "stdin", io.StringIO('{"files": [{"appointmentId": "x", "kind": "lab"}]}'))

    with pytest.raises(SystemExit) as exited:
        runpy.run_module("documents.demo_seed", run_name="__main__")

    assert exited.value.code == 2
