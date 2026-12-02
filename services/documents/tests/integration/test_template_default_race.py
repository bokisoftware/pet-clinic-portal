import asyncio
import uuid
from collections.abc import Awaitable
from datetime import UTC, datetime

import httpx
import pytest
import sqlalchemy as sa
from sqlalchemy.ext.asyncio import AsyncEngine

from documents.models import templates
from documents.repository import TemplateRow, insert_template
from tests.factories import CLINIC_ID, vet
from tests.integration.conftest import ApiHarness

BASE = "/api/documents"
TEMPLATES = f"{BASE}/clinics/{CLINIC_ID}/templates"
REPORT = {"kind": "visit_report", "name": "Report", "isDefault": False, "sections": ["reason"]}


def template_values(is_default: bool) -> dict[str, object]:
    now = datetime.now(UTC)
    return {
        "id": uuid.uuid4(),
        "clinic_id": CLINIC_ID,
        "kind": "visit_report",
        "name": "Saved elsewhere",
        "is_default": is_default,
        "intro": "",
        "closing": "",
        "sections": ["reason"],
        "created_at": now,
        "updated_at": now,
    }


def template_row(is_default: bool) -> TemplateRow:
    now = datetime.now(UTC)
    return TemplateRow(
        id=uuid.uuid4(),
        clinic_id=CLINIC_ID,
        kind="visit_report",
        name="Saved elsewhere",
        is_default=is_default,
        intro="",
        closing="",
        sections=("reason",),
        created_at=now,
        updated_at=now,
    )


async def waiting_on_a_lock(engine: AsyncEngine) -> None:
    async with asyncio.timeout(15):
        while True:
            async with engine.connect() as connection:
                waiting = await connection.execute(
                    sa.text("SELECT count(*) FROM pg_locks WHERE NOT granted AND locktype = 'transactionid'")
                )
                if waiting.scalar_one() > 0:
                    return
            await asyncio.sleep(0.05)


async def race_with_a_concurrent_default(
    engine: AsyncEngine, request: Awaitable[httpx.Response]
) -> httpx.Response:
    async with engine.connect() as other:
        transaction = await other.begin()
        await other.execute(sa.insert(templates).values(**template_values(is_default=True)))
        pending = asyncio.ensure_future(request)
        await waiting_on_a_lock(engine)
        await transaction.commit()
    return await pending


async def test_a_new_default_that_loses_the_race_is_a_conflict(api: ApiHarness, engine: AsyncEngine) -> None:
    response = await race_with_a_concurrent_default(
        engine, api.client.post(TEMPLATES, headers=vet(), json={**REPORT, "isDefault": True})
    )
    assert response.status_code == 409
    assert response.json()["code"] == "CONFLICT"
    listed = (await api.client.get(TEMPLATES, headers=vet())).json()
    assert [(t["name"], t["isDefault"]) for t in listed] == [("Saved elsewhere", True)]


async def test_making_a_template_default_during_the_race_is_a_conflict(
    api: ApiHarness, engine: AsyncEngine
) -> None:
    created = await api.client.post(TEMPLATES, headers=vet(), json=REPORT)
    template_id = created.json()["id"]
    response = await race_with_a_concurrent_default(
        engine, api.client.patch(f"{BASE}/templates/{template_id}", headers=vet(), json={"isDefault": True})
    )
    assert response.status_code == 409
    listed = (await api.client.get(TEMPLATES, headers=vet())).json()
    assert {t["name"]: t["isDefault"] for t in listed} == {"Report": False, "Saved elsewhere": True}


async def test_other_integrity_errors_still_fail_loudly(engine: AsyncEngine) -> None:
    row = template_row(is_default=False)
    async with engine.begin() as connection:
        await insert_template(connection, row)
    with pytest.raises(sa.exc.IntegrityError, match="templates_pkey"):
        async with engine.begin() as connection:
            await insert_template(connection, row)
